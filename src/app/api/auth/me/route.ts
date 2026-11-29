import { NextResponse } from 'next/server';
import { getSession, hasPatrolAccessToday } from '@/lib/auth';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const canPatrolToday = await hasPatrolAccessToday(session.userId, session.role);

  return NextResponse.json({
    user: {
      ...session,
      canPatrolToday,
    },
  });
}
