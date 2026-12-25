import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import {
  getSession,
  getUserPatrolDays,
  hasPatrolAccessToday,
} from '@/lib/auth';
import { UserRole } from '@/generated/prisma';
import { getPaymentGatewayMode } from '@/lib/payment-gateway';
import { prisma } from '@/lib/prisma';
import WargaClient from './WargaClient';
import LoadingScreen from '@/components/LoadingScreen';

async function WargaContent() {
  const session = await getSession();
  if (!session) redirect('/login');

  const [canPatrolToday, scheduledDays, house, patrolLogs, topups] =
    await Promise.all([
      hasPatrolAccessToday(session.userId, session.role),
      getUserPatrolDays(session.userId),
      session.houseId
      ? prisma.house.findUnique({ where: { id: session.houseId } })
      : Promise.resolve(null),
    session.houseId
      ? prisma.patrolLog.findMany({
          where: { houseId: session.houseId },
          orderBy: { scannedAt: 'desc' },
          take: 15,
          include: { patrolUser: { select: { name: true } } },
        })
      : Promise.resolve([]),
    session.houseId
      ? prisma.topupTransaction.findMany({
          where: { houseId: session.houseId },
          orderBy: { createdAt: 'desc' },
          take: 15,
        })
      : Promise.resolve([]),
  ]);

  let paymentMode: 'MOCK' | 'MIDTRANS_SANDBOX' | 'MIDTRANS_PRODUCTION' =
    'MIDTRANS_PRODUCTION';
  try {
    paymentMode = getPaymentGatewayMode();
  } catch {
    // Keep non-MOCK fallback so UI never exposes mock controls on misconfigured prod
  }

  return (
    <WargaClient
      userName={session.name}
      hasHouse={Boolean(session.houseId)}
      canPatrolToday={canPatrolToday}
      scheduledDays={scheduledDays}
      isBendahara={session.role === UserRole.BENDAHARA}
      paymentMode={paymentMode}
      house={
        house
          ? {
              id: house.id,
              houseNumber: house.houseNumber,
              ownerName: house.ownerName,
              activeBalance: house.activeBalance,
              dailyRate: house.dailyRate,
            }
          : null
      }
      patrolHistory={patrolLogs.map((l) => ({
        id: l.id,
        patrolDate: l.patrolDate.toISOString(),
        amountCollected: l.amountCollected,
        notes: l.notes,
        scannedAt: l.scannedAt.toISOString(),
        patrolUserName: l.patrolUser.name,
      }))}
      topupHistory={topups.map((t) => ({
        id: t.id,
        amount: t.amount,
        pgFee: t.pgFee,
        channel: t.channel,
        status: t.status,
        pgReference: t.pgReference,
        qrString: t.qrString,
        qrUrl: t.qrUrl,
        expiresAt: t.expiresAt ? t.expiresAt.toISOString() : null,
        createdAt: t.createdAt.toISOString(),
        paidAt: t.paidAt ? t.paidAt.toISOString() : null,
      }))}
    />
  );
}

export default function WargaPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <WargaContent />
    </Suspense>
  );
}
