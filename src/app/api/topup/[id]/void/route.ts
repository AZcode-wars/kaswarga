import { NextResponse } from 'next/server';
import { TopupChannel, TopupStatus, UserRole } from '@/generated/prisma';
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

      const trx = await tx.topupTransaction.findUnique({ where: { id } });
      if (!trx) {
        return { httpStatus: 404 as const, error: 'Transaksi tidak ditemukan.' };
      }
      if (trx.voidedAt) {
        return { httpStatus: 409 as const, error: 'Transaksi sudah dibatalkan sebelumnya.' };
      }
      if (trx.channel !== TopupChannel.CASH_BENDAHARA || trx.status !== TopupStatus.PAID) {
        return {
          httpStatus: 400 as const,
          error: 'Hanya setoran tunai (CASH_BENDAHARA) yang berstatus PAID yang dapat dibatalkan.',
        };
      }

      const debited = await tx.house.updateMany({
        where: {
          id: trx.houseId,
          activeBalance: { gte: trx.amount },
          cashBalance: { gte: trx.amount },
        },
        data: {
          activeBalance: { decrement: trx.amount },
          cashBalance: { decrement: trx.amount },
        },
      });

      if (debited.count === 0) {
        return {
          httpStatus: 409 as const,
          error: 'Saldo tunai rumah tidak mencukupi untuk dibatalkan (sebagian sudah terpakai scan ronda).',
        };
      }

      await tx.topupTransaction.update({
        where: { id },
        data: { voidedAt: new Date(), voidReason: reason },
      });

      await writeAuditLog(tx, {
        actorId: session.userId,
        action: 'VOID_CASH_TOPUP',
        entityType: 'TOPUP_TRANSACTION',
        entityId: trx.id,
        details: { houseId: trx.houseId, amount: trx.amount, reason },
      });

      return { httpStatus: 200 as const };
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.httpStatus });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Void cash topup error:', error);
    return NextResponse.json(
      { error: 'Gagal membatalkan setoran tunai.' },
      { status: 500 }
    );
  }
}
