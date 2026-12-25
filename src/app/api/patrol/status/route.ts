import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  getSession,
  hasPatrolAccessToday,
  isStagingPatrolTestMode,
} from '@/lib/auth';
import { formatDateISO, getPatrolDateWIB, getWibHour } from '@/lib/patrol-date';

export function isWithinPatrolWindow(
  hour: number,
  startHour: number,
  endHour: number
): boolean {
  if (startHour === endHour) return true;
  if (startHour > endHour) {
    return hour >= startHour || hour < endHour;
  }
  return hour >= startHour && hour < endHour;
}

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const canPatrol = await hasPatrolAccessToday(session.userId, session.role);
  if (!canPatrol) {
    return NextResponse.json(
      { error: 'Anda tidak terjadwal ronda malam ini.' },
      { status: 403 }
    );
  }

  const patrolDate = getPatrolDateWIB();
  const wibHour = getWibHour();

  const [settings, houses, logs] = await Promise.all([
    prisma.appSetting.findMany({
      where: { key: { in: ['patrol_start_hour', 'patrol_end_hour'] } },
    }),
    prisma.house.findMany({
      where: { isActive: true },
      orderBy: { houseNumber: 'asc' },
      select: {
        id: true,
        houseNumber: true,
        ownerName: true,
        activeBalance: true,
        dailyRate: true,
        qrToken: true,
      },
    }),
    prisma.patrolLog.findMany({
      where: { patrolDate },
      include: {
        patrolUser: { select: { name: true } },
      },
    }),
  ]);

  const startHour = Number.parseInt(
    settings.find((s) => s.key === 'patrol_start_hour')?.value ?? '22',
    10
  );
  const endHour = Number.parseInt(
    settings.find((s) => s.key === 'patrol_end_hour')?.value ?? '4',
    10
  );

  const logByHouse = new Map(logs.map((l) => [l.houseId, l]));

  const checklist = houses.map(({ qrToken, ...h }) => {
    const log = logByHouse.get(h.id);
    const qrTokenHash = crypto
      .createHash('sha256')
      .update(qrToken)
      .digest('hex')
      .slice(0, 16);
    return {
      ...h,
      qrTokenHash,
      scanned: Boolean(log),
      patrolLog: log
        ? {
            amountCollected: log.amountCollected,
            notes: log.notes,
            scannedAt: log.scannedAt,
            patrolUserName: log.patrolUser.name,
          }
        : null,
    };
  });

  const testBypass = isStagingPatrolTestMode();

  return NextResponse.json({
    patrolDate: formatDateISO(patrolDate),
    wibHour,
    patrolWindow: { startHour, endHour },
    withinWindow: testBypass || isWithinPatrolWindow(wibHour, startHour, endHour),
    testBypass,
    checklist,
  });
}
