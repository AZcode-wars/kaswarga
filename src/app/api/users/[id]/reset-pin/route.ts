import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { isVercelProduction } from '@/lib/payment-gateway';
import { writeAuditLog } from '@/lib/audit';
import { isNotFoundError } from '@/lib/validation';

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
    let newPin = '123456';
    try {
      const body = await req.json();
      if (body.newPin) newPin = String(body.newPin).trim();
    } catch {
      // Allow empty body -> reset to default 123456
    }

    if (newPin.length < 6 || newPin.length > 64) {
      return NextResponse.json(
        { error: 'PIN reset minimal 6 karakter.' },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(newPin, 10);
    const updated = await prisma.user.update({
      where: { id },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
        mustChangePin: isVercelProduction(),
      },
      select: { id: true, name: true, phone: true },
    });

    await writeAuditLog(prisma, {
      actorId: session.userId,
      action: 'RESET_PIN',
      entityType: 'USER',
      entityId: updated.id,
      details: { targetName: updated.name },
    });

    return NextResponse.json({
      success: true,
      user: updated,
      resetPin: newPin,
    });
  } catch (error) {
    console.error('Reset PIN error:', error);
    if (isNotFoundError(error)) {
      return NextResponse.json(
        { error: 'Pengguna tidak ditemukan.' },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: 'Gagal mereset PIN pengguna.' },
      { status: 400 }
    );
  }
}
