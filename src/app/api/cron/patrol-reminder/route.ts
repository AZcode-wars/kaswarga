import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { DAY_NAMES_ID, getPatrolDateWIB, getPatrolDayOfWeekWIB } from '@/lib/patrol-date';
import { isPushConfigured, sendPushToUsers } from '@/lib/push';

function isAuthorizedCron(req: Request): boolean {
  const cronSecret = (process.env.CRON_SECRET || '').trim();
  if (!cronSecret || cronSecret.length < 16) return false;

  const authHeader = req.headers.get('authorization') || '';
  const expected = `Bearer ${cronSecret}`;
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(authHeader, 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function POST(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isPushConfigured()) {
    return NextResponse.json({
      success: true,
      skipped: true,
      reason: 'vapid_not_configured',
    });
  }

  try {
    const now = new Date();
    const dayOfWeek = getPatrolDayOfWeekWIB(now);
    const dayName = DAY_NAMES_ID[dayOfWeek] ?? 'hari ini';
    const patrolDate = getPatrolDateWIB(now).toISOString().slice(0, 10);

    const [schedules, settings] = await Promise.all([
      prisma.patrolSchedule.findMany({
        where: { dayOfWeek, user: { isActive: true } },
        select: { userId: true },
      }),
      prisma.appSetting.findMany({
        where: { key: { in: ['patrol_start_hour', 'patrol_end_hour'] } },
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

    const userIds = schedules.map((s) => s.userId);
    const result = await sendPushToUsers(userIds, {
      title: `Pengingat Ronda Malam ${dayName}`,
      body: `Anda terjadwal ronda malam ini (${String(startHour).padStart(2, '0')}:00–${String(endHour).padStart(2, '0')}:00 WIB). Buka Mode Patroli saat giliran dimulai.`,
      url: '/ronda',
      tag: `patrol-reminder-${patrolDate}`,
    });

    return NextResponse.json({
      success: true,
      dayOfWeek,
      dayName,
      scheduledCount: userIds.length,
      ...result,
    });
  } catch (error) {
    console.error('Cron patrol-reminder error:', error);
    return NextResponse.json(
      { error: 'Gagal mengirim pengingat jadwal ronda.' },
      { status: 500 }
    );
  }
}
