import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth';

export async function GET() {
  const bendaharaCount = await prisma.user.count({
    where: { role: UserRole.BENDAHARA },
  });
  return NextResponse.json({ needsSetup: bendaharaCount === 0 });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name ?? '').trim();
    const phone = String(body.phone ?? '').trim();
    const password = String(body.password ?? '').trim();

    if (!name || !phone) {
      return NextResponse.json(
        { error: 'Nama lengkap dan Nomor HP wajib diisi.' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'PIN / Password minimal 6 karakter.' },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const created = await prisma.$transaction(async (tx) => {
      const existingCount = await tx.user.count({
        where: { role: UserRole.BENDAHARA },
      });

      if (existingCount > 0) {
        return null;
      }

      return tx.user.create({
        data: {
          name,
          phone,
          passwordHash,
          role: UserRole.BENDAHARA,
        },
      });
    });

    if (!created) {
      return NextResponse.json(
        { error: 'Setup awal sudah terkunci karena Bendahara sudah terdaftar.' },
        { status: 403 }
      );
    }

    const token = await signSessionToken({
      userId: created.id,
      name: created.name,
      phone: created.phone,
      role: created.role,
      houseId: created.houseId,
    });

    const response = NextResponse.json(
      {
        user: {
          id: created.id,
          name: created.name,
          phone: created.phone,
          role: created.role,
        },
      },
      { status: 201 }
    );

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error: unknown) {
    console.error('Setup error:', error);
    const message =
      error instanceof Error && error.message.includes('Unique constraint')
        ? 'Nomor HP sudah terdaftar.'
        : 'Gagal menyelesaikan setup awal.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
