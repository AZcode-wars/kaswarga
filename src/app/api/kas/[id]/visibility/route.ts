import { NextResponse } from 'next/server';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { writeAuditLog } from '@/lib/audit';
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
