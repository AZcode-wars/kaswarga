import { NextResponse } from 'next/server';
import { UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { writeAuditLog } from '@/lib/audit';
import {
  getFirstZodError,
  isNotFoundError,
  isUniqueConstraintError,
  updateUserSchema,
} from '@/lib/validation';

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
    const parsed = updateUserSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400 }
      );
    }

    const { name, phone, role, houseId, isActive } = parsed.data;

    if (id === session.userId && isActive === false) {
      return NextResponse.json(
        { error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(role !== undefined ? { role: role as UserRole } : {}),
        ...(houseId !== undefined ? { houseId } : {}),
        ...(isActive !== undefined
          ? {
              isActive,
              ...(isActive === false ? { tokenVersion: { increment: 1 } } : {}),
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        role: true,
        houseId: true,
        isActive: true,
        house: { select: { houseNumber: true } },
      },
    });

    await writeAuditLog(prisma, {
      actorId: session.userId,
      action: 'UPDATE_USER',
      entityType: 'USER',
      entityId: updated.id,
      details: { name, phone, role, houseId, isActive },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    if (isNotFoundError(error)) {
      return NextResponse.json({ error: 'Akun tidak ditemukan.' }, { status: 404 });
    }
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: 'Nomor HP sudah digunakan akun lain.' },
        { status: 409 }
      );
    }
    console.error('Update user error:', error);
    return NextResponse.json(
      { error: 'Gagal memperbarui data akun.' },
      { status: 400 }
    );
  }
}
