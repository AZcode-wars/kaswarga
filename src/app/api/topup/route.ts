import { NextResponse } from 'next/server';
import { TopupStatus, UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const statusRaw = (searchParams.get('status') || '').toUpperCase();
  const statusFilter =
    statusRaw === TopupStatus.PENDING ||
    statusRaw === TopupStatus.PAID ||
    statusRaw === TopupStatus.EXPIRED
      ? (statusRaw as TopupStatus)
      : undefined;

  const topups = await prisma.topupTransaction.findMany({
    where: statusFilter ? { status: statusFilter } : undefined,
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      house: { select: { houseNumber: true, ownerName: true } },
      createdBy: { select: { name: true } },
    },
  });

  return NextResponse.json({
    topups: topups.map((t) => ({
      id: t.id,
      houseId: t.houseId,
      houseNumber: t.house.houseNumber,
      ownerName: t.house.ownerName,
      amount: t.amount,
      pgFee: t.pgFee,
      channel: t.channel,
      status: t.status,
      pgReference: t.pgReference,
      voidedAt: t.voidedAt ? t.voidedAt.toISOString() : null,
      voidReason: t.voidReason,
      createdByName: t.createdBy.name,
      paidAt: t.paidAt ? t.paidAt.toISOString() : null,
      createdAt: t.createdAt.toISOString(),
    })),
  });
}
