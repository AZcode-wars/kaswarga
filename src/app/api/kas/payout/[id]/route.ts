import { NextResponse } from 'next/server';
import {
  LedgerType,
  PayoutStatus,
  SourceBucket,
  UserRole,
} from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { saveReceiptFile } from '@/lib/storage';
import { getFirstZodError, payoutTransitionSchema } from '@/lib/validation';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { id } = await params;
    const contentType = req.headers.get('content-type') || '';

    let rawStatus = '';
    let rawNotes: string | undefined;
    let rawFailureReason: string | undefined;
    let proofFile: File | null = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      rawStatus = String(formData.get('status') ?? '');
      const notesVal = formData.get('notes');
      if (notesVal) rawNotes = String(notesVal);
      const reasonVal = formData.get('failureReason');
      if (reasonVal) rawFailureReason = String(reasonVal);
      const fileVal = formData.get('proof');
      if (fileVal instanceof File && fileVal.size > 0) {
        if (fileVal.size > 5 * 1024 * 1024) {
          return NextResponse.json(
            { error: 'Ukuran bukti transfer maksimal 5 MB.' },
            { status: 400 }
          );
        }
        proofFile = fileVal;
      }
    } else {
      const body = await req.json();
      rawStatus = String(body.status ?? '');
      rawNotes = body.notes ? String(body.notes) : undefined;
      rawFailureReason = body.failureReason
        ? String(body.failureReason)
        : undefined;
    }

    const parsed = payoutTransitionSchema.safeParse({
      status: rawStatus.toUpperCase(),
      notes: rawNotes,
      failureReason: rawFailureReason,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { status: targetStatus, notes, failureReason } = parsed.data;

    if (targetStatus === 'FAILED' && !failureReason) {
      return NextResponse.json(
        { error: 'Alasan kegagalan wajib diisi saat menandai FAILED.' },
        { status: 400 }
      );
    }

    let uploadedProofUrl: string | null = null;
    if (proofFile && targetStatus === 'SETTLED') {
      const preview = await prisma.payoutRequest.findUnique({
        where: { id },
        select: { status: true },
      });
      if (!preview) {
        return NextResponse.json(
          { error: 'Pengajuan payout tidak ditemukan.' },
          { status: 404 }
        );
      }
      if (
        preview.status === PayoutStatus.SETTLED ||
        preview.status === PayoutStatus.FAILED
      ) {
        return NextResponse.json(
          {
            error: `Payout sudah berstatus final (${preview.status}) dan tidak dapat diubah lagi.`,
          },
          { status: 409 }
        );
      }
      uploadedProofUrl = await saveReceiptFile(proofFile);
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(742001)`;

      const existing = await tx.payoutRequest.findUnique({ where: { id } });
      if (!existing) {
        return {
          httpStatus: 404 as const,
          error: 'Pengajuan payout tidak ditemukan.',
        };
      }

      if (
        existing.status === PayoutStatus.SETTLED ||
        existing.status === PayoutStatus.FAILED
      ) {
        return {
          httpStatus: 409 as const,
          error: `Payout sudah berstatus final (${existing.status}) dan tidak dapat diubah lagi.`,
        };
      }

      if (targetStatus === 'PROCESSING') {
        if (existing.status !== PayoutStatus.REQUESTED) {
          return {
            httpStatus: 409 as const,
            error: 'Hanya payout berstatus REQUESTED yang dapat diproses.',
          };
        }

        const updated = await tx.payoutRequest.update({
          where: { id },
          data: {
            status: PayoutStatus.PROCESSING,
            processedAt: new Date(),
            ...(notes !== undefined ? { notes } : {}),
          },
        });
        return { httpStatus: 200 as const, payout: updated };
      }

      if (targetStatus === 'FAILED') {
        const updated = await tx.payoutRequest.update({
          where: { id },
          data: {
            status: PayoutStatus.FAILED,
            failedAt: new Date(),
            failureReason: failureReason ?? null,
            ...(notes !== undefined ? { notes } : {}),
          },
        });
        return { httpStatus: 200 as const, payout: updated };
      }

      // targetStatus === 'SETTLED'
      const entry = await tx.kasLedger.create({
        data: {
          type: LedgerType.PAYOUT_PG,
          sourceBucket: SourceBucket.DIGITAL_PG,
          amount: existing.amount,
          description: `Payout PG ke ${existing.bankName} ${existing.accountNumber} a.n. ${existing.accountHolder}`,
          receiptUrl: uploadedProofUrl ?? existing.proofUrl ?? null,
          recordedById: session.userId,
        },
      });

      const updated = await tx.payoutRequest.update({
        where: { id },
        data: {
          status: PayoutStatus.SETTLED,
          processedAt: existing.processedAt ?? new Date(),
          settledAt: new Date(),
          proofUrl: uploadedProofUrl ?? existing.proofUrl ?? null,
          ledgerEntryId: entry.id,
          ...(notes !== undefined ? { notes } : {}),
        },
      });

      return { httpStatus: 200 as const, payout: updated, entry };
    });

    if ('error' in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.httpStatus }
      );
    }

    return NextResponse.json({
      payout: result.payout,
      entry: 'entry' in result ? result.entry : undefined,
    });
  } catch (error) {
    console.error('Update payout status error:', error);
    return NextResponse.json(
      { error: 'Gagal memperbarui status payout PG.' },
      { status: 500 }
    );
  }
}
