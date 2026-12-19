import { NextResponse } from 'next/server';
import { TopupChannel, TopupStatus } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import {
  calculateQrisPgFee,
  createDynamicQrisCharge,
  getPaymentGatewayMode,
} from '@/lib/payment-gateway';
import {
  getFirstZodError,
  isUniqueConstraintError,
  qrisTopupSchema,
} from '@/lib/validation';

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
    const headerKey = req.headers.get('idempotency-key')?.trim() || undefined;
    const parsed = qrisTopupSchema.safeParse({
      ...body,
      idempotencyKey: body?.idempotencyKey ?? headerKey,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { amount, idempotencyKey } = parsed.data;
    const mode = getPaymentGatewayMode();

    if (idempotencyKey) {
      const existing = await prisma.topupTransaction.findUnique({
        where: { idempotencyKey },
      });
      if (existing && existing.houseId === session.houseId) {
        return NextResponse.json(
          {
            transaction: existing,
            qrString: existing.qrString,
            qrUrl: existing.qrUrl,
            expiresAt: existing.expiresAt?.toISOString() ?? null,
            mode,
            idempotent: true,
          },
          { status: 200 }
        );
      }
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

    const feeBreakdown = calculateQrisPgFee(amount, mode);

    const pendingTrx = await prisma.topupTransaction.create({
      data: {
        houseId: house.id,
        amount,
        grossAmount: feeBreakdown.grossAmount,
        pgFee: feeBreakdown.pgFee,
        netAmount: feeBreakdown.netAmount,
        dailyRateSet: house.dailyRate,
        channel: TopupChannel.QRIS_PG,
        idempotencyKey: idempotencyKey ?? null,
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
      data: {
        pgReference: charge.pgReference,
        qrString: charge.qrString,
        qrUrl: charge.qrUrl,
        expiresAt: charge.expiresAt ? new Date(charge.expiresAt) : null,
      },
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
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: 'Permintaan top-up duplikat terdeteksi. Silakan cek riwayat.' },
        { status: 409 }
      );
    }
    console.error('Create QRIS topup error:', error);
    return NextResponse.json(
      { error: 'Gagal membuat tagihan QRIS.' },
      { status: 500 }
    );
  }
}
