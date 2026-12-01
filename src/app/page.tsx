import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { UserRole } from '@/generated/prisma';
import { getSession } from '@/lib/auth';
import LoadingScreen from '@/components/LoadingScreen';

async function HomeRedirect(): Promise<never> {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  if (session.role === UserRole.BENDAHARA) {
    redirect('/bendahara');
  }
  if (session.role === UserRole.RONDA) {
    redirect('/ronda');
  }
  redirect('/warga');
}

export default function HomePage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <HomeRedirect />
    </Suspense>
  );
}
