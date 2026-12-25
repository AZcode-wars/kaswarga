import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { UserRole } from '@/generated/prisma';
import { getSession, getUserPatrolDays, hasPatrolAccessToday } from '@/lib/auth';
import { isVercelProduction } from '@/lib/payment-gateway';
import BendaharaClient from './BendaharaClient';
import LoadingScreen from '@/components/LoadingScreen';

async function BendaharaGuard() {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }
  if (session.role !== UserRole.BENDAHARA) {
    redirect('/');
  }

  const [canPatrolToday, scheduledDays] = await Promise.all([
    hasPatrolAccessToday(session.userId, session.role),
    getUserPatrolDays(session.userId),
  ]);

  return (
    <BendaharaClient
      userName={session.name}
      canPatrolToday={canPatrolToday}
      scheduledDays={scheduledDays}
      hasHouse={Boolean(session.houseId)}
      isProduction={isVercelProduction()}
    />
  );
}

export default function BendaharaPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <BendaharaGuard />
    </Suspense>
  );
}
