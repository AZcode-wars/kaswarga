import { NextResponse } from 'next/server';
import { LedgerType, SourceBucket, UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { getKasSummary } from '@/lib/ledger';

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const amount = Number.parseInt(String(body.amount ?? 0), 10);
    const bankInfo = String(body.bankInfo ?? '').trim();

    if (!Number.isInteger(amount) || amount <= 0) {
      return NextResponse.json(
        { error: 'Nominal payout harus bilangan bulat lebih dari 0.' },
        { status: 400 }
      );
    }

    if (!bankInfo) {
      return NextResponse.json(
        { error: 'Tujuan rekening RT wajib diisi.' },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // Advisory lock agar dua request payout/pengeluaran/scan paralel tidak menembus saldo PG
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(742001)`;

      const summary = await getKasSummary(tx);

      // Payout Guardrail: tidak boleh melebihi Kas RT Sah yang berada di PG
      if (amount > summary.availableKas.digitalPg) {
        return {
          status: 400 as const,
          error: `Payout ditolak oleh Guardrail! Maksimal Kas RT Sah di PG yang dapat dicairkan adalah Rp ${summary.availableKas.digitalPg.toLocaleString('id-ID')}. (Titipan warga Rp ${summary.uncollected.digitalPg.toLocaleString('id-ID')} terkunci).`,
        };
      }

      const entry = await tx.kasLedger.create({
        data: {
          type: LedgerType.PAYOUT_PG,
          sourceBucket: SourceBucket.DIGITAL_PG,
          amount,
          description: `Payout PG (Mock) ke ${bankInfo}`,
          recordedById: session.userId,
        },
      });

      return { status: 201 as const, entry };
    });

    if ('error' in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({ entry: result.entry }, { status: 201 });
  } catch (error) {
    console.error('Payout PG error:', error);
    return NextResponse.json(
      { error: 'Gagal memproses payout PG.' },
      { status: 500 }
    );
  }
}
