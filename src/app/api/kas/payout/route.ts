import { NextResponse } from 'next/server';
import { PayoutStatus, UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { getKasSummary } from '@/lib/ledger';
import { getFirstZodError, payoutCreateSchema } from '@/lib/validation';

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const payouts = await prisma.payoutRequest.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      requestedBy: { select: { name: true } },
    },
  });

  return NextResponse.json({
    payouts: payouts.map((p) => ({
      id: p.id,
      amount: p.amount,
      bankName: p.bankName,
      accountNumber: p.accountNumber,
      accountHolder: p.accountHolder,
      status: p.status,
      proofUrl: p.proofUrl,
      notes: p.notes,
      failureReason: p.failureReason,
      requestedByName: p.requestedBy.name,
      processedAt: p.processedAt ? p.processedAt.toISOString() : null,
      settledAt: p.settledAt ? p.settledAt.toISOString() : null,
      failedAt: p.failedAt ? p.failedAt.toISOString() : null,
      ledgerEntryId: p.ledgerEntryId,
      createdAt: p.createdAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = payoutCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { amount, bankName, accountNumber, accountHolder, notes } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      // Advisory lock agar dua request payout/pengeluaran/scan paralel tidak menembus saldo PG tersedia
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(742001)`;

      const summary = await getKasSummary(tx);

      if (amount > summary.availableKas.withdrawableDigitalPg) {
        return {
          status: 400 as const,
          error: `Pengajuan payout ditolak oleh Guardrail! Maksimal Kas RT Sah di PG yang dapat diajukan adalah Rp ${summary.availableKas.withdrawableDigitalPg.toLocaleString('id-ID')} (setelah dikurangi MDR Rp ${summary.totals.pgFee.toLocaleString('id-ID')} & payout tertahan Rp ${summary.totals.pendingPayoutPg.toLocaleString('id-ID')}).`,
        };
      }

      const payout = await tx.payoutRequest.create({
        data: {
          amount,
          bankName,
          accountNumber,
          accountHolder,
          notes: notes ?? null,
          status: PayoutStatus.REQUESTED,
          requestedById: session.userId,
        },
        include: {
          requestedBy: { select: { name: true } },
        },
      });

      return { status: 201 as const, payout };
    });

    if ('error' in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    const p = result.payout;
    return NextResponse.json(
      {
        payout: {
          id: p.id,
          amount: p.amount,
          bankName: p.bankName,
          accountNumber: p.accountNumber,
          accountHolder: p.accountHolder,
          status: p.status,
          proofUrl: p.proofUrl,
          notes: p.notes,
          failureReason: p.failureReason,
          requestedByName: p.requestedBy.name,
          createdAt: p.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create payout request error:', error);
    return NextResponse.json(
      { error: 'Gagal membuat pengajuan payout PG.' },
      { status: 500 }
    );
  }
}
