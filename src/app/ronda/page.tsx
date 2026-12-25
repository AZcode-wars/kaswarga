import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import {
  getSession,
  getUserPatrolDays,
  hasPatrolAccessToday,
} from '@/lib/auth';
import RondaClient from './RondaClient';
import LoadingScreen from '@/components/LoadingScreen';

async function RondaContent() {
  const session = await getSession();
  if (!session) redirect('/login');

  const [canPatrol, scheduledDays] = await Promise.all([
    hasPatrolAccessToday(session.userId, session.role),
    getUserPatrolDays(session.userId),
  ]);

  if (!canPatrol) {
    redirect('/warga');
  }

  return (
    <RondaClient
      userName={session.name}
      hasHouse={Boolean(session.houseId)}
      scheduledDays={scheduledDays}
    />
  );
}

export default function RondaPage() {
  return (
    <Suspense fallback={<LoadingScreen dark />}>
      <RondaContent />
    </Suspense>
  );
}
