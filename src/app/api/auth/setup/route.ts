import crypto from 'crypto';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth';
import { isVercelProduction } from '@/lib/payment-gateway';
import {
  getFirstZodError,
  isUniqueConstraintError,
  setupSchema,
} from '@/lib/validation';

function checkSetupToken(req: Request, bodyToken?: string): boolean {
  const configured = (process.env.SETUP_TOKEN || '').trim();
  if (!configured) {
    return !isVercelProduction();
  }
  const provided =
    (req.headers.get('x-setup-token') || bodyToken || '').trim();
  const a = Buffer.from(configured, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function GET() {
  const bendaharaCount = await prisma.user.count({
    where: { role: UserRole.BENDAHARA },
  });
  return NextResponse.json({ needsSetup: bendaharaCount === 0 });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!checkSetupToken(req, typeof body.setupToken === 'string' ? body.setupToken : undefined)) {
      return NextResponse.json(
        { error: 'SETUP_TOKEN tidak valid atau belum dikonfigurasi.' },
        { status: 403 }
      );
    }

    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { name, phone, password } = parsed.data;
    const passwordHash = await bcrypt.hash(password, 10);

    const created = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(742002)`;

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
          tokenVersion: 0,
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
      tokenVersion: created.tokenVersion,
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
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: 'Nomor HP sudah terdaftar.' },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: 'Gagal menyelesaikan setup awal.' },
      { status: 400 }
    );
  }
}
