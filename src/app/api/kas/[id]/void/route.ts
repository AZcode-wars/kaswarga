import { NextResponse } from 'next/server';
import { LedgerType, UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { writeAuditLog } from '@/lib/audit';
import { getFirstZodError, voidReasonSchema } from '@/lib/validation';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = voidReasonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { reason } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(742001)`;

      const entry = await tx.kasLedger.findUnique({ where: { id } });
      if (!entry) {
        return { httpStatus: 404 as const, error: 'Catatan kas tidak ditemukan.' };
      }

      if (entry.voidedAt) {
        return { httpStatus: 409 as const, error: 'Catatan kas ini sudah dibatalkan sebelumnya.' };
      }

      if (entry.type !== LedgerType.OUT_EXPENSE) {
        return {
          httpStatus: 400 as const,
          error: 'Hanya catatan pengeluaran (OUT_EXPENSE) yang dapat dibatalkan dengan koreksi.',
        };
      }

      await tx.kasLedger.update({
        where: { id },
        data: { voidedAt: new Date(), voidReason: reason },
      });

      const reversal = await tx.kasLedger.create({
        data: {
          type: LedgerType.IN_JIMPITAN,
          sourceBucket: entry.sourceBucket,
          amount: entry.amount,
          description: `Koreksi/Batal: ${entry.description} (${reason})`,
          isPublic: entry.isPublic,
          reversalOfId: entry.id,
          recordedById: session.userId,
        },
      });

      await writeAuditLog(tx, {
        actorId: session.userId,
        action: 'VOID_EXPENSE',
        entityType: 'KAS_LEDGER',
        entityId: entry.id,
        details: { amount: entry.amount, reason, reversalId: reversal.id },
      });

      return { httpStatus: 200 as const, reversal };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.httpStatus });
    }

    return NextResponse.json({ success: true, reversal: result.reversal });
  } catch (error) {
    console.error('Void kas entry error:', error);
    return NextResponse.json(
      { error: 'Gagal membatalkan catatan kas.' },
      { status: 500 }
    );
  }
}
