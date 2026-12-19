import { NextResponse } from 'next/server';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const [schedules, users] = await Promise.all([
    prisma.patrolSchedule.findMany({
      orderBy: [{ dayOfWeek: 'asc' }, { createdAt: 'asc' }],
      include: {
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
            role: true,
            house: { select: { houseNumber: true } },
          },
        },
      },
    }),
    prisma.user.findMany({
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        phone: true,
        role: true,
        house: { select: { houseNumber: true } },
      },
    }),
  ]);

  return NextResponse.json({ schedules, users });
}

import {
  getFirstZodError,
  isNotFoundError,
  scheduleCreateSchema,
} from '@/lib/validation';

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const rawUserIds: unknown[] = Array.isArray(body.userIds)
      ? body.userIds
      : body.userId
        ? [body.userId]
        : [];

    const parsed = scheduleCreateSchema.safeParse({
      dayOfWeek: body.dayOfWeek,
      userIds: Array.from(
        new Set(rawUserIds.map((id) => String(id).trim()).filter(Boolean))
      ),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { dayOfWeek, userIds } = parsed.data;

    const result = await prisma.patrolSchedule.createMany({
      data: userIds.map((userId) => ({
        dayOfWeek,
        userId,
      })),
      skipDuplicates: true,
    });

    return NextResponse.json({ addedCount: result.count }, { status: 201 });
  } catch (error) {
    console.error('Create schedule error:', error);
    return NextResponse.json(
      { error: 'Gagal menambahkan jadwal ronda.' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'ID wajib diisi.' }, { status: 400 });
    }
    await prisma.patrolSchedule.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete schedule error:', error);
    if (isNotFoundError(error)) {
      return NextResponse.json(
        { error: 'Jadwal tidak ditemukan.' },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { error: 'Gagal menghapus jadwal ronda.' },
      { status: 400 }
    );
  }
}
