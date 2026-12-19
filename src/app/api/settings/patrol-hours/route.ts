import { NextResponse } from 'next/server';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { writeAuditLog } from '@/lib/audit';
import { getFirstZodError, patrolHoursSchema } from '@/lib/validation';

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const settings = await prisma.appSetting.findMany({
    where: { key: { in: ['patrol_start_hour', 'patrol_end_hour'] } },
  });

  const startHour = Number.parseInt(
    settings.find((s) => s.key === 'patrol_start_hour')?.value ?? '22',
    10
  );
  const endHour = Number.parseInt(
    settings.find((s) => s.key === 'patrol_end_hour')?.value ?? '4',
    10
  );

  return NextResponse.json({ startHour, endHour });
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = patrolHoursSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { startHour, endHour } = parsed.data;

    await prisma.$transaction([
      prisma.appSetting.upsert({
        where: { key: 'patrol_start_hour' },
        update: { value: String(startHour) },
        create: { key: 'patrol_start_hour', value: String(startHour) },
      }),
      prisma.appSetting.upsert({
        where: { key: 'patrol_end_hour' },
        update: { value: String(endHour) },
        create: { key: 'patrol_end_hour', value: String(endHour) },
      }),
    ]);

    await writeAuditLog(prisma, {
      actorId: session.userId,
      action: 'UPDATE_PATROL_HOURS',
      entityType: 'APP_SETTING',
      entityId: 'patrol_hours',
      details: { startHour, endHour },
    });

    return NextResponse.json({ startHour, endHour });
  } catch (error) {
    console.error('Update patrol hours error:', error);
    return NextResponse.json(
      { error: 'Gagal menyimpan jam operasional ronda.' },
      { status: 500 }
    );
  }
}
