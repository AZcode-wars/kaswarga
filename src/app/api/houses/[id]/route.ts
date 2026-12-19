import { NextResponse } from 'next/server';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { id } = await params;
    const body = await req.json();
    const houseNumber = body.houseNumber ? String(body.houseNumber).trim() : undefined;
    const ownerName = body.ownerName ? String(body.ownerName).trim() : undefined;
    const dailyRate =
      body.dailyRate !== undefined
        ? Number.parseInt(String(body.dailyRate), 10)
        : undefined;

    if (
      dailyRate !== undefined &&
      (!Number.isInteger(dailyRate) || dailyRate <= 0 || dailyRate % 500 !== 0)
    ) {
      return NextResponse.json(
        { error: 'Tarif harian harus bilangan bulat kelipatan Rp 500.' },
        { status: 400 }
      );
    }

    const house = await prisma.house.update({
      where: { id },
      data: {
        ...(houseNumber ? { houseNumber } : {}),
        ...(ownerName ? { ownerName } : {}),
        ...(dailyRate !== undefined ? { dailyRate } : {}),
      },
    });

    return NextResponse.json({ house });
  } catch (error) {
    console.error('Update house error:', error);
    return NextResponse.json(
      { error: 'Gagal memperbarui data rumah.' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== UserRole.BENDAHARA) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { id } = await params;
    const result = await prisma.$transaction(async (tx) => {
      const house = await tx.house.findUnique({
        where: { id },
        select: {
          id: true,
          houseNumber: true,
          activeBalance: true,
          _count: {
            select: {
              topupTransactions: true,
              patrolLogs: true,
            },
          },
        },
      });

      if (!house) {
        return {
          status: 404 as const,
          error: 'Rumah tidak ditemukan.',
        };
      }

      if (
        house.activeBalance > 0 ||
        house._count.topupTransactions > 0 ||
        house._count.patrolLogs > 0
      ) {
        return {
          status: 409 as const,
          error:
            'Rumah tidak dapat dihapus karena masih memiliki saldo atau riwayat transaksi/ronda. Menghapusnya akan merusak akurasi buku kas.',
        };
      }

      await tx.house.delete({ where: { id } });
      return { status: 200 as const };
    });

    if ('error' in result) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete house error:', error);
    return NextResponse.json(
      { error: 'Gagal menghapus rumah.' },
      { status: 400 }
    );
  }
}
