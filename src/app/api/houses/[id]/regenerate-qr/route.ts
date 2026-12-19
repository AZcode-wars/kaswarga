import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { writeAuditLog } from '@/lib/audit';
import { isNotFoundError } from '@/lib/validation';

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { id } = await params;
    const qrToken = `qr-${crypto.randomUUID()}`;

    const house = await prisma.house.update({
      where: { id },
      data: { qrToken },
    });

    await writeAuditLog(prisma, {
      actorId: session.userId,
      action: 'REGENERATE_QR',
      entityType: 'HOUSE',
      entityId: house.id,
      details: { houseNumber: house.houseNumber },
    });

    return NextResponse.json({ house });
  } catch (error) {
    if (isNotFoundError(error)) {
      return NextResponse.json({ error: 'Rumah tidak ditemukan.' }, { status: 404 });
    }
    console.error('Regenerate QR error:', error);
    return NextResponse.json(
      { error: 'Gagal membuat ulang kode QR.' },
      { status: 500 }
    );
  }
}
