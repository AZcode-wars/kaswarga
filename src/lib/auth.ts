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
  return new SignJWT({ ...payload })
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
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function hasPatrolAccessToday(
  userId: string,
  role: UserRole
): Promise<boolean> {
  if (role === UserRole.RONDA) return true;
  const dayOfWeek = getPatrolDayOfWeekWIB();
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
