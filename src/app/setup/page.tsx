import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import SetupClient from './SetupClient';
import LoadingScreen from '@/components/LoadingScreen';

async function SetupGuard() {
  await connection();
  const bendaharaCount = await prisma.user.count({
    where: { role: UserRole.BENDAHARA },
  });

  if (bendaharaCount > 0) {
    redirect('/login');
  }

  return <SetupClient />;
}

export default function SetupPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <SetupGuard />
    </Suspense>
  );
}
