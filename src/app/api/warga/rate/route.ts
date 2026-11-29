import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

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
    const dailyRate = Number.parseInt(String(body.dailyRate ?? 0), 10);

    if (!Number.isInteger(dailyRate) || dailyRate < 500 || dailyRate % 500 !== 0) {
      return NextResponse.json(
        { error: 'Tarif per malam harus kelipatan Rp 500 (minimal Rp 500).' },
        { status: 400 }
      );
    }

    const house = await prisma.house.update({
      where: { id: session.houseId },
      data: { dailyRate },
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
