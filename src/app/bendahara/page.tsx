import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { UserRole } from '@/generated/prisma';
import { getSession } from '@/lib/auth';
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

  return <BendaharaClient userName={session.name} />;
}

export default function BendaharaPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <BendaharaGuard />
    </Suspense>
  );
}
