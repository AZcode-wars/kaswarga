import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { reconcilePendingTopups } from '@/lib/reconcile-topups';

function isAuthorizedCron(req: Request): boolean {
  const cronSecret = (process.env.CRON_SECRET || '').trim();
  if (!cronSecret || cronSecret.length < 16) return false;

  const authHeader = req.headers.get('authorization') || '';
  const expected = `Bearer ${cronSecret}`;
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(authHeader, 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function POST(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const summary = await reconcilePendingTopups(50);
    return NextResponse.json({ success: true, ...summary });
  } catch (error) {
    console.error('Cron reconcile-topups error:', error);
    return NextResponse.json(
      { error: 'Gagal menjalankan rekonsiliasi top-up.' },
      { status: 500 }
    );
  }
}
