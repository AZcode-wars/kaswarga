import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      phone: true,
      role: true,
      houseId: true,
      createdAt: true,
      house: {
        select: { houseNumber: true },
      },
    },
  });

  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const name = String(body.name ?? '').trim();
    const phone = String(body.phone ?? '').trim();
    const roleRaw = String(body.role ?? 'WARGA').toUpperCase();
    const houseId = body.houseId ? String(body.houseId).trim() : null;
    const pin = String(body.pin ?? '123456').trim();

    if (!name || !phone) {
      return NextResponse.json(
        { error: 'Nama dan Nomor HP wajib diisi.' },
        { status: 400 }
      );
    }

    if (
      roleRaw !== UserRole.WARGA &&
      roleRaw !== UserRole.RONDA &&
      roleRaw !== UserRole.BENDAHARA
    ) {
      return NextResponse.json({ error: 'Role tidak valid.' }, { status: 400 });
    }
    const role = roleRaw as UserRole;

    if (role === UserRole.WARGA && !houseId) {
      return NextResponse.json(
        { error: 'Akun Warga wajib dihubungkan ke Rumah.' },
        { status: 400 }
      );
    }

    if (pin.length < 6) {
      return NextResponse.json(
        { error: 'PIN/Password awal minimal 6 karakter.' },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(pin, 10);

    const user = await prisma.user.create({
      data: {
        name,
        phone,
        passwordHash,
        role,
        houseId: role === UserRole.WARGA ? houseId : houseId || null,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        role: true,
        houseId: true,
        createdAt: true,
        house: { select: { houseNumber: true } },
      },
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error: unknown) {
    console.error('Create user error:', error);
    const message =
      error instanceof Error && error.message.includes('Unique constraint')
        ? 'Nomor HP sudah terdaftar pada akun lain.'
        : 'Gagal membuat akun baru.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
