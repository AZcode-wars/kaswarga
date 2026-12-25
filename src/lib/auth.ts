import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { UserRole } from '@/generated/prisma';
import { prisma } from './prisma';
import { getPatrolDayOfWeekWIB } from './patrol-date';

export const SESSION_COOKIE_NAME = 'kaswarga_session';

export interface SessionPayload {
  userId: string;
  name: string;
  phone: string;
  role: UserRole;
  houseId: string | null;
  tokenVersion: number;
  mustChangePin?: boolean;
}

const WEAK_PINS = new Set([
  '123456',
  '654321',
  '000000',
  '111111',
  '222222',
  '333333',
  '444444',
  '555555',
  '666666',
  '777777',
  '888888',
  '999999',
  '123123',
  '112233',
  '012345',
  '987654',
]);

export function isWeakPin(pin: string): boolean {
  const trimmed = pin.trim();
  if (WEAK_PINS.has(trimmed)) return true;
  if (/^(\d)\1+$/.test(trimmed)) return true;
  return false;
}

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'JWT_SECRET wajib diset minimal 32 karakter di environment production.'
      );
    }
    return new TextEncoder().encode(
      secret || 'kaswarga-dev-secret-change-in-production-32chars'
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    userId: payload.userId,
    name: payload.name,
    phone: payload.phone,
    role: payload.role,
    houseId: payload.houseId,
    tokenVersion: payload.tokenVersion,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getJwtSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    if (
      typeof payload.userId !== 'string' ||
      typeof payload.role !== 'string' ||
      typeof payload.phone !== 'string'
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      name: String(payload.name ?? ''),
      phone: payload.phone,
      role: payload.role as UserRole,
      houseId: typeof payload.houseId === 'string' ? payload.houseId : null,
      tokenVersion:
        typeof payload.tokenVersion === 'number' ? payload.tokenVersion : 0,
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const decoded = await verifySessionToken(token);
  if (!decoded) return null;

  // Verifikasi terhadap DB agar perubahan/reset PIN & penonaktifan akun langsung mencabut sesi lama
  const dbUser = await prisma.user.findUnique({
    where: { id: decoded.userId },
    select: {
      id: true,
      name: true,
      phone: true,
      role: true,
      houseId: true,
      isActive: true,
      tokenVersion: true,
      mustChangePin: true,
    },
  });

  if (!dbUser || !dbUser.isActive || dbUser.tokenVersion !== decoded.tokenVersion) {
    return null;
  }

  return {
    userId: dbUser.id,
    name: dbUser.name,
    phone: dbUser.phone,
    role: dbUser.role,
    houseId: dbUser.houseId,
    tokenVersion: dbUser.tokenVersion,
    mustChangePin: dbUser.mustChangePin,
  };
}

export function isStagingPatrolTestMode(): boolean {
  return (
    process.env.VERCEL_ENV !== 'production' &&
    process.env.STAGING_BYPASS_PATROL === 'true'
  );
}

export async function hasPatrolAccessOnDay(
  userId: string,
  dayOfWeek: number
): Promise<boolean> {
  if (isStagingPatrolTestMode()) return true;
  const schedule = await prisma.patrolSchedule.findUnique({
    where: {
      dayOfWeek_userId: {
        dayOfWeek,
        userId,
      },
    },
  });
  return Boolean(schedule);
}

export async function hasPatrolAccessToday(
  userId: string,
  _role?: UserRole
): Promise<boolean> {
  void _role;
  return hasPatrolAccessOnDay(userId, getPatrolDayOfWeekWIB());
}

export async function getUserPatrolDays(userId: string): Promise<number[]> {
  if (isStagingPatrolTestMode()) return [0, 1, 2, 3, 4, 5, 6];
  const rows = await prisma.patrolSchedule.findMany({
    where: { userId },
    select: { dayOfWeek: true },
    orderBy: { dayOfWeek: 'asc' },
  });
  return rows.map((r) => r.dayOfWeek);
}
