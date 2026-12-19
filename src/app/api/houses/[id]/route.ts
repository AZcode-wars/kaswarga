import { NextResponse } from 'next/server';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

import {
  getFirstZodError,
  isNotFoundError,
  isUniqueConstraintError,
  updateHouseSchema,
} from '@/lib/validation';
import { writeAuditLog } from '@/lib/audit';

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
    const parsed = updateHouseSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { houseNumber, ownerName, dailyRate, isActive } = parsed.data;

    const house = await prisma.house.update({
      where: { id },
      data: {
        ...(houseNumber ? { houseNumber } : {}),
        ...(ownerName ? { ownerName } : {}),
        ...(dailyRate !== undefined ? { dailyRate } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
      },
    });

    await writeAuditLog(prisma, {
      actorId: session.userId,
      action: isActive === false ? 'ARCHIVE_HOUSE' : 'UPDATE_HOUSE',
      entityType: 'HOUSE',
      entityId: house.id,
      details: { houseNumber, ownerName, dailyRate, isActive },
    });

    return NextResponse.json({ house });
  } catch (error) {
    console.error('Update house error:', error);
    if (isNotFoundError(error)) {
      return NextResponse.json(
        { error: 'Rumah tidak ditemukan.' },
        { status: 404 }
      );
    }
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: 'Nomor rumah sudah digunakan.' },
        { status: 409 }
      );
    }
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
