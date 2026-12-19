import crypto from 'crypto';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth';
import { isVercelProduction } from '@/lib/payment-gateway';
import { getFirstZodError, loginSchema } from '@/lib/validation';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

function getClientKey(phone: string, req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for') || '';
  const ip = forwarded.split(',')[0]?.trim() || 'unknown';
  const ipHash = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 12);
  return `login:${phone}:${ipHash}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { phone, password } = parsed.data;
    const attemptKey = getClientKey(phone, req);
    const now = new Date();

    const attempt = await prisma.loginAttempt.findUnique({
      where: { key: attemptKey },
    });

    if (attempt?.lockedUntil && attempt.lockedUntil > now) {
      const waitMin = Math.max(
        1,
        Math.ceil((attempt.lockedUntil.getTime() - now.getTime()) / 60_000)
      );
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${waitMin} menit.`,
        },
        { status: 429 }
      );
    }

    const recordFailure = async () => {
      const nextCount = (attempt?.lockedUntil && attempt.lockedUntil <= now ? 0 : (attempt?.failedCount ?? 0)) + 1;
      const lockedUntil =
        nextCount >= MAX_FAILED_ATTEMPTS
          ? new Date(Date.now() + LOCK_DURATION_MS)
          : null;
      await prisma.loginAttempt.upsert({
        where: { key: attemptKey },
        update: { failedCount: nextCount, lockedUntil },
        create: { key: attemptKey, failedCount: nextCount, lockedUntil },
      });
    };

    const user = await prisma.user.findUnique({
      where: { phone },
    });

    if (!user || !user.isActive) {
      await recordFailure();
      return NextResponse.json(
        { error: 'Nomor HP atau PIN/Password salah.' },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      await recordFailure();
      return NextResponse.json(
        { error: 'Nomor HP atau PIN/Password salah.' },
        { status: 401 }
      );
    }

    // Reset pencatat gagal saat login berhasil
    if (attempt) {
      await prisma.loginAttempt.delete({ where: { key: attemptKey } }).catch(() => {});
    }

    // Wajib ganti PIN default hanya berlaku di Vercel Production (di staging bebas untuk testing)
    const requirePinChange =
      isVercelProduction() && (user.mustChangePin || password.trim() === '123456');

    const token = await signSessionToken({
      userId: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      houseId: user.houseId,
      tokenVersion: user.tokenVersion,
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        houseId: user.houseId,
        mustChangePin: requirePinChange,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server.' },
      { status: 500 }
    );
  }
}
