import { NextResponse } from 'next/server';
import { TopupChannel, TopupStatus, UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const houseId = String(body.houseId ?? '').trim();
    const amount = Number.parseInt(String(body.amount ?? 0), 10);

    if (!houseId) {
      return NextResponse.json(
        { error: 'Rumah warga wajib dipilih.' },
        { status: 400 }
      );
    }

    if (!Number.isInteger(amount) || amount <= 0) {
      return NextResponse.json(
        { error: 'Nominal setoran harus bilangan bulat lebih dari 0.' },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedHouse = await tx.house.update({
        where: { id: houseId },
        data: {
          activeBalance: { increment: amount },
        },
      });

      const transaction = await tx.topupTransaction.create({
        data: {
          houseId,
          amount,
          dailyRateSet: updatedHouse.dailyRate,
          channel: TopupChannel.CASH_BENDAHARA,
          status: TopupStatus.PAID,
          createdById: session.userId,
          paidAt: new Date(),
        },
      });

      return { house: updatedHouse, transaction };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error('Cash topup error:', error);
    return NextResponse.json(
      { error: 'Gagal mencatat setoran tunai.' },
      { status: 500 }
    );
  }
}
