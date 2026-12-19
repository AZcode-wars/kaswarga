import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { readReceiptObject } from '@/lib/storage';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ key: string[] }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { key: keySegments } = await params;
  const key = keySegments.join('/');

  if (
    !key ||
    key.includes('..') ||
    !(key.startsWith('receipts/') || key.includes('/receipts/'))
  ) {
    return NextResponse.json({ error: 'Invalid key' }, { status: 400 });
  }

  try {
    const object = await readReceiptObject(key);
    if (!object) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    return new NextResponse(Buffer.from(object.body), {
      status: 200,
      headers: {
        'Content-Type': object.contentType,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (error) {
    console.error('Read receipt error:', error);
    return NextResponse.json(
      { error: 'Gagal memuat foto nota.' },
      { status: 404 }
    );
  }
}
