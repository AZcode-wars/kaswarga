import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const endpoint = String(body?.endpoint ?? '').trim();
    const p256dh = String(body?.keys?.p256dh ?? '').trim();
    const auth = String(body?.keys?.auth ?? '').trim();

    if (!endpoint || !p256dh || !auth || !endpoint.startsWith('https://')) {
      return NextResponse.json(
        { error: 'Data subscription notifikasi tidak valid.' },
        { status: 400 }
      );
    }

    const userAgent = req.headers.get('user-agent')?.slice(0, 250) ?? null;

    await prisma.pushSubscription.upsert({
      where: { endpoint },
      update: {
        userId: session.userId,
        p256dh,
        auth,
        userAgent,
      },
      create: {
        userId: session.userId,
        endpoint,
        p256dh,
        auth,
        userAgent,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Push subscribe error:', error);
    return NextResponse.json(
      { error: 'Gagal menyimpan langganan notifikasi.' },
      { status: 500 }
    );
  }
}
