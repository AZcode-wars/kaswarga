import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import {
  createUserSchema,
  getFirstZodError,
  isUniqueConstraintError,
} from '@/lib/validation';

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
      isActive: true,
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
    const parsed = createUserSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { name, phone, role, houseId, pin } = parsed.data;
    const passwordHash = await bcrypt.hash(pin, 10);

    const user = await prisma.user.create({
      data: {
        name,
        phone,
        passwordHash,
        role: role as UserRole,
        houseId: role === 'WARGA' ? houseId : houseId || null,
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
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: 'Nomor HP sudah terdaftar pada akun lain.' },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: 'Gagal membuat akun baru.' },
      { status: 400 }
    );
  }
}
