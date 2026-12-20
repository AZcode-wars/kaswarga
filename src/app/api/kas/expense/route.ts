import { after, NextResponse } from 'next/server';
import { LedgerType, SourceBucket, UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { getKasSummary } from '@/lib/ledger';
import { saveReceiptFile } from '@/lib/storage';
import { writeAuditLog } from '@/lib/audit';
import { sendPushToAllActiveUsers } from '@/lib/push';
import { MAX_EXPENSE_AMOUNT } from '@/lib/validation';

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const amount = Number.parseInt(String(formData.get('amount') ?? 0), 10);
    const sourceBucketRaw = String(formData.get('sourceBucket') ?? '');
    const description = String(formData.get('description') ?? '').trim();
    const isPublicRaw = String(formData.get('isPublic') ?? 'false').toLowerCase();
    const isPublic = isPublicRaw === 'true' || isPublicRaw === '1' || isPublicRaw === 'on';
    const receiptFile = formData.get('receipt');

    if (
      sourceBucketRaw !== SourceBucket.DIGITAL_PG &&
      sourceBucketRaw !== SourceBucket.CASH_HAND
    ) {
      return NextResponse.json(
        { error: 'Sumber dana tidak valid.' },
        { status: 400 }
      );
    }
    const sourceBucket = sourceBucketRaw as SourceBucket;

    if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_EXPENSE_AMOUNT) {
      return NextResponse.json(
        {
          error: `Nominal pengeluaran harus antara Rp 1 dan Rp ${MAX_EXPENSE_AMOUNT.toLocaleString('id-ID')}.`,
        },
        { status: 400 }
      );
    }

    if (!description) {
      return NextResponse.json(
        { error: 'Keterangan pengeluaran wajib diisi.' },
        { status: 400 }
      );
    }

    // Validasi kecukupan saldo SEBELUM mengunggah file nota agar tidak meninggalkan file yatim
    const preSummary = await getKasSummary(prisma);
    const preAvailable =
      sourceBucket === SourceBucket.DIGITAL_PG
        ? preSummary.availableKas.withdrawableDigitalPg
        : preSummary.availableKas.cashHand;

    if (amount > preAvailable) {
      return NextResponse.json(
        {
          error: `Saldo Kas Sah pada ${sourceBucket === SourceBucket.DIGITAL_PG ? 'Digital PG' : 'Cash Bendahara'} tidak cukup (tersedia Rp ${preAvailable.toLocaleString('id-ID')}).`,
        },
        { status: 400 }
      );
    }

    let receiptUrl: string | null = null;
    if (receiptFile instanceof File && receiptFile.size > 0) {
      if (receiptFile.size > 5 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'Ukuran foto nota maksimal 5 MB.' },
          { status: 400 }
        );
      }
      receiptUrl = await saveReceiptFile(receiptFile);
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(742001)`;

      const summary = await getKasSummary(tx);
      const availableForBucket =
        sourceBucket === SourceBucket.DIGITAL_PG
          ? summary.availableKas.withdrawableDigitalPg
          : summary.availableKas.cashHand;

      if (amount > availableForBucket) {
        return {
          status: 400 as const,
          error: `Saldo Kas Sah pada ${sourceBucket === SourceBucket.DIGITAL_PG ? 'Digital PG' : 'Cash Bendahara'} tidak cukup (tersedia Rp ${availableForBucket.toLocaleString('id-ID')}).`,
        };
      }

      const entry = await tx.kasLedger.create({
        data: {
          type: LedgerType.OUT_EXPENSE,
          sourceBucket,
          amount,
          description,
          receiptUrl,
          isPublic,
          recordedById: session.userId,
        },
      });

      await writeAuditLog(tx, {
        actorId: session.userId,
        action: 'CREATE_EXPENSE',
        entityType: 'KAS_LEDGER',
        entityId: entry.id,
        details: { amount, sourceBucket, description, isPublic },
      });

      return { status: 201 as const, entry };
    });

    if ('error' in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    if (result.entry.isPublic) {
      after(async () => {
        try {
          await sendPushToAllActiveUsers({
            title: 'Laporan Kas RT Baru',
            body: `${description} — Rp ${amount.toLocaleString('id-ID')}.`,
            url: '/warga',
            tag: `kas-public-${result.entry.id}`,
          });
        } catch (err) {
          console.error('Push notification error (expense):', err);
        }
      });
    }

    return NextResponse.json({ entry: result.entry }, { status: 201 });
  } catch (error) {
    console.error('Expense error:', error);
    const message =
      error instanceof Error && error.message.includes('Format file tidak valid')
        ? error.message
        : 'Gagal mencatat pengeluaran kas.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
