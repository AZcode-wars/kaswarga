import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import {
  getSession,
  isWeakPin,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/lib/auth';
import { isVercelProduction } from '@/lib/payment-gateway';
import { writeAuditLog } from '@/lib/audit';

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const currentPin = String(body.currentPin ?? '');
    const newPin = String(body.newPin ?? '').trim();

    if (!currentPin || !newPin) {
      return NextResponse.json(
        { error: 'PIN lama dan PIN baru wajib diisi.' },
        { status: 400 }
      );
    }

    if (newPin.length < 6 || newPin.length > 64) {
      return NextResponse.json(
        { error: 'PIN/Password baru minimal 6 karakter.' },
        { status: 400 }
      );
    }

    if (isVercelProduction() && isWeakPin(newPin)) {
      return NextResponse.json(
        {
          error:
            'PIN terlalu mudah ditebak (hindari 123456, angka berurutan, atau angka yang sama semua).',
        },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const valid = await bcrypt.compare(currentPin, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: 'PIN/Password lama tidak cocok.' },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(newPin, 10);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        mustChangePin: false,
        tokenVersion: { increment: 1 },
      },
    });

    await writeAuditLog(prisma, {
      actorId: user.id,
      action: 'CHANGE_PIN',
      entityType: 'USER',
      entityId: user.id,
    });

    // Perbarui cookie sesi perangkat saat ini agar tidak ikut logout
    const newToken = await signSessionToken({
      userId: updated.id,
      name: updated.name,
      phone: updated.phone,
      role: updated.role,
      houseId: updated.houseId,
      tokenVersion: updated.tokenVersion,
    });

    const response = NextResponse.json({ success: true });
    response.cookies.set(SESSION_COOKIE_NAME, newToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json(
      { error: 'Gagal mengubah PIN/Password.' },
      { status: 500 }
    );
  }
}
