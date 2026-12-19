import { NextResponse } from 'next/server';
import {
  LedgerType,
  Prisma,
  SourceBucket,
  TopupChannel,
  TopupStatus,
} from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession, hasPatrolAccessToday } from '@/lib/auth';
import { getPatrolDateWIB, getWibHour, getWibTimeString } from '@/lib/patrol-date';
import { isWithinPatrolWindow } from '../status/route';

const COOLDOWN_MS = 10_000;

export async function POST(req: Request) {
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
    const qrToken = String(body.qrToken ?? '').trim();
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!qrToken) {
      return NextResponse.json(
        { error: 'Token QR rumah tidak valid.' },
        { status: 400 }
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
    const wibHour = getWibHour();

    if (!isWithinPatrolWindow(wibHour, startHour, endHour)) {
      return NextResponse.json(
        {
          error: `Scan hanya diizinkan pada jam operasional ronda (${String(startHour).padStart(2, '0')}:00 - ${String(endHour).padStart(2, '0')}:00 WIB). Sekarang jam ${getWibTimeString()} WIB.`,
        },
        { status: 403 }
      );
    }

    const patrolDate = getPatrolDateWIB();

    const result = await prisma.$transaction(async (tx) => {
      // Cari rumah berdasarkan qr_token
      const house = await tx.house.findUnique({
        where: { qrToken },
      });

      if (!house) {
        return { status: 404 as const, error: 'QR Rumah tidak terdaftar.' };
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
          error: `Rumah ${house.houseNumber} sudah dipindai pada siklus malam ini.`,
        };
      }

      // Validasi 3: Anti-Batch Scan Cooldown (minimal 10 detik)
      const lastScanByUser = await tx.patrolLog.findFirst({
        where: { patrolUserId: session.userId },
        orderBy: { scannedAt: 'desc' },
      });

      if (lastScanByUser) {
        const elapsedMs = Date.now() - lastScanByUser.scannedAt.getTime();
        if (elapsedMs < COOLDOWN_MS) {
          const waitSec = Math.ceil((COOLDOWN_MS - elapsedMs) / 1000);
          return {
            status: 429 as const,
            error: `Tunggu ${waitSec} detik sebelum memindai rumah berikutnya.`,
          };
        }
      }

      // Advisory lock agar atribusi bucket DIGITAL_PG vs CASH_HAND dan saldo kas konsisten saat scan konkuren
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(742001)`;

      // Hitung nominal potong (Pay-per-Scan, 0 jika saldo < tarif)
      const deductAmount =
        house.activeBalance >= house.dailyRate ? house.dailyRate : 0;

      if (deductAmount > 0) {
        const debited = await tx.house.updateMany({
          where: {
            id: house.id,
            activeBalance: { gte: deductAmount },
          },
          data: {
            activeBalance: { decrement: deductAmount },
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
        },
      });

      if (deductAmount > 0) {
        // Tentukan bucket sumber dana berdasarkan sisa uncollected PG vs Cash
        const [pgTopupAgg, pgInAgg] = await Promise.all([
          tx.topupTransaction.aggregate({
            where: {
              channel: TopupChannel.QRIS_PG,
              status: TopupStatus.PAID,
            },
            _sum: { amount: true },
          }),
          tx.kasLedger.aggregate({
            where: {
              type: LedgerType.IN_JIMPITAN,
              sourceBucket: SourceBucket.DIGITAL_PG,
            },
            _sum: { amount: true },
          }),
        ]);

        const pgUncollected =
          (pgTopupAgg._sum.amount ?? 0) - (pgInAgg._sum.amount ?? 0);

        const sourceBucket =
          pgUncollected >= deductAmount
            ? SourceBucket.DIGITAL_PG
            : SourceBucket.CASH_HAND;

        await tx.kasLedger.create({
          data: {
            type: LedgerType.IN_JIMPITAN,
            sourceBucket,
            amount: deductAmount,
            description: `Jimpitan malam Rumah ${house.houseNumber}`,
            recordedById: session.userId,
          },
        });
      }

      return {
        status: 201 as const,
        houseNumber: house.houseNumber,
        ownerName: house.ownerName,
        amountCollected: deductAmount,
        remainingBalance: house.activeBalance - deductAmount,
        patrolLog,
      };
    });

    if ('error' in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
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
