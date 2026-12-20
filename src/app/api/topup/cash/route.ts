import { after, NextResponse } from 'next/server';
import { TopupChannel, TopupStatus, UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { isHouseLowBalance, sendPushToHouse } from '@/lib/push';
import {
  cashTopupSchema,
  getFirstZodError,
  isNotFoundError,
  isUniqueConstraintError,
} from '@/lib/validation';

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const headerKey = req.headers.get('idempotency-key')?.trim() || undefined;
    const parsed = cashTopupSchema.safeParse({
      ...body,
      idempotencyKey: body?.idempotencyKey ?? headerKey,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { houseId, amount, idempotencyKey } = parsed.data;

    if (idempotencyKey) {
      const existing = await prisma.topupTransaction.findUnique({
        where: { idempotencyKey },
        include: { house: true },
      });
      if (existing) {
        return NextResponse.json(
          { house: existing.house, transaction: existing, idempotent: true },
          { status: 200 }
        );
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedHouse = await tx.house.update({
        where: { id: houseId },
        data: {
          activeBalance: { increment: amount },
          cashBalance: { increment: amount },
        },
      });

      if (!isHouseLowBalance(updatedHouse.activeBalance, updatedHouse.dailyRate)) {
        await tx.house.update({
          where: { id: houseId },
          data: { lastLowBalanceNotifAt: null },
        });
      }

      const transaction = await tx.topupTransaction.create({
        data: {
          houseId,
          amount,
          grossAmount: amount,
          pgFee: 0,
          netAmount: amount,
          dailyRateSet: updatedHouse.dailyRate,
          channel: TopupChannel.CASH_BENDAHARA,
          idempotencyKey: idempotencyKey ?? null,
          status: TopupStatus.PAID,
          createdById: session.userId,
          paidAt: new Date(),
        },
      });

      return { house: updatedHouse, transaction };
    });

    after(async () => {
      try {
        await sendPushToHouse(result.house.id, {
          title: `Setoran Tunai ${result.house.houseNumber} Berhasil`,
          body: `Saldo bertambah Rp ${amount.toLocaleString('id-ID')}. Saldo aktif: Rp ${result.house.activeBalance.toLocaleString('id-ID')}.`,
          url: '/warga',
          tag: `topup-${result.transaction.id}`,
        });
      } catch (err) {
        console.error('Push notification error (cash topup):', err);
      }
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (isNotFoundError(error)) {
      return NextResponse.json(
        { error: 'Data rumah tidak ditemukan.' },
        { status: 404 }
      );
    }
    if (isUniqueConstraintError(error)) {
      const headerKey = req.headers.get('idempotency-key')?.trim();
      if (headerKey) {
        const existing = await prisma.topupTransaction.findUnique({
          where: { idempotencyKey: headerKey },
          include: { house: true },
        });
        if (existing) {
          return NextResponse.json(
            { house: existing.house, transaction: existing, idempotent: true },
            { status: 200 }
          );
        }
      }
      return NextResponse.json(
        { error: 'Transaksi duplikat terdeteksi.' },
        { status: 409 }
      );
    }
    console.error('Cash topup error:', error);
    return NextResponse.json(
      { error: 'Gagal mencatat setoran tunai.' },
      { status: 500 }
    );
  }
}
