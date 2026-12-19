import { NextResponse } from 'next/server';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const trx = await prisma.topupTransaction.findUnique({
    where: { id },
    include: {
      house: { select: { id: true, activeBalance: true, houseNumber: true } },
    },
  });

  if (!trx) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  if (
    session.role !== UserRole.BENDAHARA &&
    trx.houseId !== session.houseId
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return NextResponse.json({
    transaction: {
      id: trx.id,
      status: trx.status,
      amount: trx.amount,
      grossAmount: trx.grossAmount,
      pgFee: trx.pgFee,
      netAmount: trx.netAmount,
      pgReference: trx.pgReference,
      qrString: trx.qrString,
      qrUrl: trx.qrUrl,
      expiresAt: trx.expiresAt ? trx.expiresAt.toISOString() : null,
      paidAt: trx.paidAt ? trx.paidAt.toISOString() : null,
    },
    activeBalance: trx.house.activeBalance,
  });
}
