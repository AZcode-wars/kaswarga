import { after, NextResponse } from 'next/server';
import { LedgerType, UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { writeAuditLog } from '@/lib/audit';
import { sendPushToAllActiveUsers } from '@/lib/push';
import { isNotFoundError } from '@/lib/validation';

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
    const body = await req.json();
    const isPublic = Boolean(body.isPublic);

    const existing = await prisma.kasLedger.findUnique({
      where: { id },
      select: { id: true, type: true, isPublic: true, voidedAt: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'Catatan kas tidak ditemukan.' },
        { status: 404 }
      );
    }

    const updated = await prisma.kasLedger.update({
      where: { id },
      data: { isPublic },
    });

    await writeAuditLog(prisma, {
      actorId: session.userId,
      action: 'TOGGLE_LEDGER_VISIBILITY',
      entityType: 'KAS_LEDGER',
      entityId: id,
      details: { isPublic },
    });

    if (
      updated.type === LedgerType.OUT_EXPENSE &&
      !existing.isPublic &&
      isPublic &&
      !updated.voidedAt
    ) {
      after(async () => {
        try {
          await sendPushToAllActiveUsers({
            title: 'Laporan Kas RT Baru',
            body: `${updated.description} — Rp ${updated.amount.toLocaleString('id-ID')}.`,
            url: '/warga',
            tag: `kas-public-${updated.id}`,
          });
        } catch (err) {
          console.error('Push notification error (visibility):', err);
        }
      });
    }

    return NextResponse.json({ entry: updated });
  } catch (error) {
    if (isNotFoundError(error)) {
      return NextResponse.json(
        { error: 'Catatan kas tidak ditemukan.' },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: 'Gagal mengubah visibilitas catatan kas.' },
      { status: 500 }
    );
  }
}
