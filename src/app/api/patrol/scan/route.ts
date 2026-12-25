import { after, NextResponse } from 'next/server';
import {
  LedgerType,
  SourceBucket,
  UserRole,
} from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import {
  getSession,
  hasPatrolAccessOnDay,
  hasPatrolAccessToday,
  isStagingPatrolTestMode,
} from '@/lib/auth';
import {
  getPatrolDateWIB,
  getPatrolDayOfWeekWIB,
  getWibHour,
  getWibTimeString,
  resolveOfflineScanTime,
} from '@/lib/patrol-date';
import {
  sendPushToHouse,
  shouldSendLowBalanceNotif,
} from '@/lib/push';
import { isUniqueConstraintError } from '@/lib/validation';
import { isWithinPatrolWindow } from '../status/route';

const COOLDOWN_MS = 10_000;

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const qrToken = String(body.qrToken ?? '').trim();
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!qrToken) {
      return NextResponse.json(
        { error: 'Token QR rumah tidak valid.' },
        { status: 400 }
      );
    }

    const { effectiveTime, isOfflineSync } = resolveOfflineScanTime(
      body.scannedAtClient
    );

    // Validasi hak piket sesuai hari scan efektif (mengizinkan sync offline lewat jam 06:00 WIB)
    const targetDayOfWeek = getPatrolDayOfWeekWIB(effectiveTime);
    const canPatrol = isOfflineSync
      ? await hasPatrolAccessOnDay(session.userId, targetDayOfWeek)
      : await hasPatrolAccessToday(session.userId, session.role);

    if (!canPatrol) {
      return NextResponse.json(
        { error: 'Akses ditolak: Anda tidak terjadwal piket ronda pada siklus tersebut.' },
        { status: 403 }
      );
    }

    // Validasi 1: Time-Window Check (WIB)
    const settings = await prisma.appSetting.findMany({
      where: { key: { in: ['patrol_start_hour', 'patrol_end_hour'] } },
    });
    const startHour = Number.parseInt(
      settings.find((s) => s.key === 'patrol_start_hour')?.value ?? '22',
      10
    );
    const endHour = Number.parseInt(
      settings.find((s) => s.key === 'patrol_end_hour')?.value ?? '4',
      10
    );
    const wibHour = getWibHour(effectiveTime);

    if (!isStagingPatrolTestMode() && !isWithinPatrolWindow(wibHour, startHour, endHour)) {
      return NextResponse.json(
        {
          error: `Scan hanya diizinkan pada jam operasional ronda (${String(startHour).padStart(2, '0')}:00 - ${String(endHour).padStart(2, '0')}:00 WIB). Waktu scan ${getWibTimeString(effectiveTime)} WIB.`,
        },
        { status: 403 }
      );
    }

    const patrolDate = getPatrolDateWIB(effectiveTime);

    const result = await prisma.$transaction(async (tx) => {
      // Cari rumah berdasarkan qr_token
      const house = await tx.house.findUnique({
        where: { qrToken },
      });

      if (!house) {
        return { status: 404 as const, error: 'QR Rumah tidak terdaftar.' };
      }

      if (!house.isActive) {
        return {
          status: 409 as const,
          code: 'HOUSE_ARCHIVED' as const,
          houseNumber: house.houseNumber,
          ownerName: house.ownerName,
          error: `Rumah ${house.houseNumber} sedang diarsipkan/nonaktif.`,
        };
      }

      // Validasi 2: Idempotency / 1x Scan per siklus malam ronda
      const existingScan = await tx.patrolLog.findUnique({
        where: {
          houseId_patrolDate: {
            houseId: house.id,
            patrolDate,
          },
        },
      });

      if (existingScan) {
        return {
          status: 409 as const,
          code: 'ALREADY_SCANNED' as const,
          error: `Rumah ${house.houseNumber} sudah dipindai pada siklus malam ini.`,
        };
      }

      // Validasi 3: Anti-Batch Scan Cooldown (minimal 10 detik)
      const nearbyScanByUser = isOfflineSync
        ? await tx.patrolLog.findFirst({
            where: {
              patrolUserId: session.userId,
              houseId: { not: house.id },
              scannedAt: {
                gt: new Date(effectiveTime.getTime() - COOLDOWN_MS),
                lt: new Date(effectiveTime.getTime() + COOLDOWN_MS),
              },
            },
            orderBy: { scannedAt: 'desc' },
          })
        : await tx.patrolLog.findFirst({
            where: { patrolUserId: session.userId },
            orderBy: { scannedAt: 'desc' },
          });

      if (nearbyScanByUser) {
        const refMs = isOfflineSync ? effectiveTime.getTime() : Date.now();
        const elapsedMs = Math.abs(
          refMs - nearbyScanByUser.scannedAt.getTime()
        );
        if (elapsedMs < COOLDOWN_MS) {
          const waitSec = Math.max(
            1,
            Math.ceil((COOLDOWN_MS - elapsedMs) / 1000)
          );
          return {
            status: 429 as const,
            code: 'COOLDOWN_ACTIVE' as const,
            retryAfterSec: waitSec,
            error: `Tunggu ${waitSec} detik sebelum memindai rumah berikutnya.`,
          };
        }
      }

      // Advisory lock agar atribusi bucket DIGITAL_PG vs CASH_HAND dan saldo kas konsisten saat scan konkuren
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(742001)`;

      // Hitung nominal potong (Pay-per-Scan, 0 jika saldo < tarif)
      const deductAmount =
        house.activeBalance >= house.dailyRate ? house.dailyRate : 0;

      // Konsumsi per-rumah: habiskan pgBalance dulu, sisanya dari cashBalance (split jika lintas bucket)
      const pgTake = Math.min(house.pgBalance, deductAmount);
      const cashTake = deductAmount - pgTake;

      if (deductAmount > 0) {
        const debited = await tx.house.updateMany({
          where: {
            id: house.id,
            activeBalance: { gte: deductAmount },
            pgBalance: { gte: pgTake },
            cashBalance: { gte: cashTake },
          },
          data: {
            activeBalance: { decrement: deductAmount },
            ...(pgTake > 0 ? { pgBalance: { decrement: pgTake } } : {}),
            ...(cashTake > 0 ? { cashBalance: { decrement: cashTake } } : {}),
          },
        });
        if (debited.count === 0) {
          return {
            status: 409 as const,
            error: 'Saldo rumah berubah saat proses scan. Silakan coba lagi.',
          };
        }
      }

      const patrolLog = await tx.patrolLog.create({
        data: {
          houseId: house.id,
          patrolUserId: session.userId,
          amountCollected: deductAmount,
          patrolDate,
          notes,
          ...(isOfflineSync ? { scannedAt: effectiveTime } : {}),
        },
      });

      if (pgTake > 0) {
        await tx.kasLedger.create({
          data: {
            type: LedgerType.IN_JIMPITAN,
            sourceBucket: SourceBucket.DIGITAL_PG,
            amount: pgTake,
            description:
              cashTake > 0
                ? `Jimpitan malam Rumah ${house.houseNumber} (porsi Digital PG)`
                : `Jimpitan malam Rumah ${house.houseNumber}`,
            recordedById: session.userId,
          },
        });
      }

      if (cashTake > 0) {
        await tx.kasLedger.create({
          data: {
            type: LedgerType.IN_JIMPITAN,
            sourceBucket: SourceBucket.CASH_HAND,
            amount: cashTake,
            description:
              pgTake > 0
                ? `Jimpitan malam Rumah ${house.houseNumber} (porsi Cash)`
                : `Jimpitan malam Rumah ${house.houseNumber}`,
            recordedById: session.userId,
          },
        });
      }

      const remainingBalance = house.activeBalance - deductAmount;
      const shouldNotifyLowBalance = shouldSendLowBalanceNotif(
        remainingBalance,
        house.dailyRate,
        house.lastLowBalanceNotifAt
      );

      if (shouldNotifyLowBalance) {
        await tx.house.update({
          where: { id: house.id },
          data: { lastLowBalanceNotifAt: new Date() },
        });
      }

      return {
        status: 201 as const,
        houseId: house.id,
        houseNumber: house.houseNumber,
        ownerName: house.ownerName,
        amountCollected: deductAmount,
        remainingBalance,
        dailyRate: house.dailyRate,
        shouldNotifyLowBalance,
        patrolLog,
      };
    });

    if ('error' in result) {
      return NextResponse.json(
        {
          error: result.error,
          ...('code' in result ? { code: result.code } : {}),
          ...('retryAfterSec' in result
            ? { retryAfterSec: result.retryAfterSec }
            : {}),
          ...('houseNumber' in result
            ? { houseNumber: result.houseNumber }
            : {}),
          ...('ownerName' in result ? { ownerName: result.ownerName } : {}),
        },
        { status: result.status }
      );
    }

    after(async () => {
      try {
        const noteSuffix = notes ? ` • Catatan: ${notes}` : '';
        await sendPushToHouse(result.houseId, {
          title: `Rumah ${result.houseNumber} Telah Dipindai`,
          body:
            result.amountCollected > 0
              ? `Jimpitan Rp ${result.amountCollected.toLocaleString('id-ID')} tercatat.${noteSuffix}`
              : `Kehadiran ronda tercatat (saldo Rp 0).${noteSuffix}`,
          url: '/warga',
          tag: `patrol-scan-${result.patrolLog.id}`,
        });

        if (result.shouldNotifyLowBalance) {
          await sendPushToHouse(result.houseId, {
            title: `Saldo Jimpitan ${result.houseNumber} Hampir Habis`,
            body: `Sisa saldo Rp ${result.remainingBalance.toLocaleString('id-ID')} (di bawah 3× tarif Rp ${result.dailyRate.toLocaleString('id-ID')}). Segera top-up via QRIS.`,
            url: '/warga',
            tag: `low-balance-${result.houseId}`,
          });
        }
      } catch (err) {
        console.error('Push notification error (patrol scan):', err);
      }
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: 'Rumah ini sudah dipindai pada siklus malam ini.' },
        { status: 409 }
      );
    }
    console.error('Patrol scan error:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memproses scan ronda.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const canPatrol = await hasPatrolAccessToday(session.userId, session.role);
  if (!canPatrol) {
    return NextResponse.json(
      { error: 'Akses ditolak: Anda tidak terjadwal piket ronda malam ini.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const patrolLogId = String(body.patrolLogId ?? '').trim();
    const rawNotes = String(body.notes ?? '').trim();
    const notes = rawNotes ? rawNotes.slice(0, 200) : null;

    if (!patrolLogId) {
      return NextResponse.json(
        { error: 'ID catatan ronda tidak valid.' },
        { status: 400 }
      );
    }

    const log = await prisma.patrolLog.findUnique({
      where: { id: patrolLogId },
      select: { id: true, patrolUserId: true },
    });

    if (!log) {
      return NextResponse.json(
        { error: 'Catatan ronda tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (
      log.patrolUserId !== session.userId &&
      session.role !== UserRole.BENDAHARA
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const updated = await prisma.patrolLog.update({
      where: { id: patrolLogId },
      data: { notes },
    });

    return NextResponse.json({ success: true, patrolLog: updated });
  } catch (error) {
    console.error('Update patrol notes error:', error);
    return NextResponse.json(
      { error: 'Gagal menyimpan catatan ronda.' },
      { status: 500 }
    );
  }
}
