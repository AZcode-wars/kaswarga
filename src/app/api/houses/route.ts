import { NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import {
  createHouseSchema,
  getFirstZodError,
  isUniqueConstraintError,
} from '@/lib/validation';

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const houses = await prisma.house.findMany({
    orderBy: { houseNumber: 'asc' },
    include: {
      users: {
        select: { id: true, name: true, phone: true, role: true },
      },
    },
  });

  return NextResponse.json({ houses });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createHouseSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { houseNumber, ownerName, phone, pin } = parsed.data;
    const qrToken = `qr-${crypto.randomUUID()}`;

    const created = await prisma.$transaction(async (tx) => {
      const house = await tx.house.create({
        data: {
          houseNumber,
          ownerName,
          qrToken,
          dailyRate: 1000,
          activeBalance: 0,
          pgBalance: 0,
          cashBalance: 0,
        },
      });

      if (phone) {
        const passwordHash = await bcrypt.hash(pin, 10);
        await tx.user.create({
          data: {
            name: ownerName,
            phone,
            passwordHash,
            role: UserRole.WARGA,
            houseId: house.id,
          },
        });
      }

      return house;
    });

    return NextResponse.json({ house: created }, { status: 201 });
  } catch (error: unknown) {
    console.error('Create house error:', error);
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: 'Nomor rumah atau nomor HP sudah terdaftar.' },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: 'Gagal menambahkan rumah.' },
      { status: 400 }
    );
  }
}
