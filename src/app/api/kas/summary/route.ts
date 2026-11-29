import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { getKasSummary } from '@/lib/ledger';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [summary, entries] = await Promise.all([
    getKasSummary(prisma),
    prisma.kasLedger.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: {
        recordedBy: { select: { name: true } },
      },
    }),
  ]);

  return NextResponse.json({
    summary,
    entries: entries.map((e) => ({
      id: e.id,
      type: e.type,
      sourceBucket: e.sourceBucket,
      amount: e.amount,
      description: e.description,
      receiptUrl: e.receiptUrl,
      recordedByName: e.recordedBy.name,
      createdAt: e.createdAt.toISOString(),
    })),
  });
}
