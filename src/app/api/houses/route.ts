import { NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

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
    const houseNumber = String(body.houseNumber ?? '').trim();
    const ownerName = String(body.ownerName ?? '').trim();
    const phone = body.phone ? String(body.phone).trim() : '';
    const pin = body.pin ? String(body.pin).trim() : '123456';

    if (!houseNumber || !ownerName) {
      return NextResponse.json(
        { error: 'Nomor rumah dan nama pemilik wajib diisi.' },
        { status: 400 }
      );
    }

    const qrToken = `qr-${crypto.randomUUID()}`;

    const created = await prisma.$transaction(async (tx) => {
      const house = await tx.house.create({
        data: {
          houseNumber,
          ownerName,
          qrToken,
          dailyRate: 1000,
          activeBalance: 0,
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
    const message =
      error instanceof Error && error.message.includes('Unique constraint')
        ? 'Nomor rumah atau nomor HP sudah terdaftar.'
        : 'Gagal menambahkan rumah.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
