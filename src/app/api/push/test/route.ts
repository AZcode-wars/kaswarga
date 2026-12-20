import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { isPushConfigured, sendPushToUsers } from '@/lib/push';

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isPushConfigured()) {
    return NextResponse.json(
      { error: 'VAPID key belum dikonfigurasi di server.' },
      { status: 503 }
    );
  }

  const result = await sendPushToUsers([session.userId], {
    title: 'KasWarga — Tes Notifikasi',
    body: 'Notifikasi push berhasil terhubung ke perangkat Anda.',
    url: session.role === 'BENDAHARA' ? '/bendahara' : '/warga',
    tag: 'kaswarga-test',
  });

  if (result.sent === 0) {
    return NextResponse.json(
      { error: 'Belum ada perangkat aktif yang terdaftar untuk akun ini.' },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true, ...result });
}
