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
      where: { role: { in: [UserRole.WARGA, UserRole.RONDA] } },
      orderBy: { name: 'asc' },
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

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const dayOfWeek = Number.parseInt(String(body.dayOfWeek ?? -1), 10);
    const userId = String(body.userId ?? '').trim();

    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      return NextResponse.json(
        { error: 'Hari ronda tidak valid (0 = Ahad s/d 6 = Sabtu).' },
        { status: 400 }
      );
    }

    if (!userId) {
      return NextResponse.json(
        { error: 'Warga / petugas piket wajib dipilih.' },
        { status: 400 }
      );
    }

    const schedule = await prisma.patrolSchedule.create({
      data: {
        dayOfWeek,
        userId,
      },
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
    });

    return NextResponse.json({ schedule }, { status: 201 });
  } catch (error: unknown) {
    console.error('Create schedule error:', error);
    const message =
      error instanceof Error && error.message.includes('Unique constraint')
        ? 'Warga tersebut sudah dijadwalkan pada hari ini.'
        : 'Gagal menambahkan jadwal ronda.';
    return NextResponse.json({ error: message }, { status: 400 });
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
    return NextResponse.json(
      { error: 'Gagal menghapus jadwal ronda.' },
      { status: 400 }
    );
  }
}
