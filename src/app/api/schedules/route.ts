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
      orderBy: [{ patrolDate: 'asc' }, { createdAt: 'asc' }],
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
    const patrolDateStr = String(body.patrolDate ?? '').trim();
    const userId = String(body.userId ?? '').trim();

    if (!patrolDateStr || !userId) {
      return NextResponse.json(
        { error: 'Tanggal ronda dan warga wajib diisi.' },
        { status: 400 }
      );
    }

    const patrolDate = new Date(`${patrolDateStr}T00:00:00.000Z`);
    if (Number.isNaN(patrolDate.getTime())) {
      return NextResponse.json(
        { error: 'Format tanggal tidak valid (YYYY-MM-DD).' },
        { status: 400 }
      );
    }

    const schedule = await prisma.patrolSchedule.create({
      data: {
        patrolDate,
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
        ? 'Warga tersebut sudah dijadwalkan pada tanggal ini.'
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
