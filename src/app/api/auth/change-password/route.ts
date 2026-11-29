import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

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

    if (newPin.length < 6) {
      return NextResponse.json(
        { error: 'PIN/Password baru minimal 6 karakter.' },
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
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json(
      { error: 'Gagal mengubah PIN/Password.' },
      { status: 500 }
    );
  }
}
