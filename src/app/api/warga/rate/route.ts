import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { dailyRateSchema, getFirstZodError } from '@/lib/validation';

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session || !session.houseId) {
    return NextResponse.json(
      { error: 'Akun Anda tidak terhubung ke rumah warga.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = dailyRateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const house = await prisma.house.update({
      where: { id: session.houseId },
      data: { dailyRate: parsed.data.dailyRate },
    });

    return NextResponse.json({ house });
  } catch (error) {
    console.error('Update warga dailyRate error:', error);
    return NextResponse.json(
      { error: 'Gagal memperbarui tarif jimpitan.' },
      { status: 500 }
    );
  }
}
