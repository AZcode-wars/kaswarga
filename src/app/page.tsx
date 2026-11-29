import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { UserRole } from '@/generated/prisma';
import { getSession } from '@/lib/auth';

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
    <Suspense fallback={<div className="p-4 text-sm text-gray-500">Memuat...</div>}>
      <HomeRedirect />
    </Suspense>
  );
}
