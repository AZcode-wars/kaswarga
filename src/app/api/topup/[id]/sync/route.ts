import { NextResponse } from 'next/server';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { reconcileTopupTransaction } from '@/lib/reconcile-topups';

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const trx = await prisma.topupTransaction.findUnique({
      where: { id },
      select: { id: true, houseId: true },
    });

    if (!trx) {
      return NextResponse.json(
        { error: 'Transaksi tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (
      session.role !== UserRole.BENDAHARA &&
      trx.houseId !== session.houseId
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const result = await reconcileTopupTransaction(id);
    if (!result) {
      return NextResponse.json(
        { error: 'Transaksi tidak ditemukan.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ result });
  } catch (error) {
    console.error('Sync topup status error:', error);
    return NextResponse.json(
      { error: 'Gagal memeriksa status pembayaran ke gateway.' },
      { status: 502 }
    );
  }
}
