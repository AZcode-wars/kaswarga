import { NextResponse } from 'next/server';
import { TopupChannel, TopupStatus } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { createDynamicQrisCharge } from '@/lib/payment-gateway';

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.houseId) {
    return NextResponse.json(
      { error: 'Akun Anda tidak terhubung ke rumah warga.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const amount = Number.parseInt(String(body.amount ?? 0), 10);

    if (!Number.isInteger(amount) || amount < 1000 || amount % 500 !== 0) {
      return NextResponse.json(
        { error: 'Nominal top-up minimal Rp 1.000 dan kelipatan Rp 500.' },
        { status: 400 }
      );
    }

    const house = await prisma.house.findUnique({
      where: { id: session.houseId },
    });

    if (!house) {
      return NextResponse.json(
        { error: 'Data rumah tidak ditemukan.' },
        { status: 404 }
      );
    }

    const pendingTrx = await prisma.topupTransaction.create({
      data: {
        houseId: house.id,
        amount,
        dailyRateSet: house.dailyRate,
        channel: TopupChannel.QRIS_PG,
        status: TopupStatus.PENDING,
        createdById: session.userId,
      },
    });

    let charge;
    try {
      charge = await createDynamicQrisCharge({
        merchantRef: pendingTrx.id,
        amount,
        customerName: session.name,
        customerPhone: session.phone,
      });
    } catch (chargeError) {
      // Hapus baris PENDING yatim agar database tidak kotor jika Midtrans gagal/timeout
      await prisma.topupTransaction
        .delete({ where: { id: pendingTrx.id } })
        .catch(() => {});
      throw chargeError;
    }

    const updatedTrx = await prisma.topupTransaction.update({
      where: { id: pendingTrx.id },
      data: { pgReference: charge.pgReference },
    });

    return NextResponse.json(
      {
        transaction: updatedTrx,
        qrString: charge.qrString,
        qrUrl: charge.qrUrl,
        expiresAt: charge.expiresAt,
        mode: charge.mode,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create QRIS topup error:', error);
    return NextResponse.json(
      { error: 'Gagal membuat tagihan QRIS.' },
      { status: 500 }
    );
  }
}
