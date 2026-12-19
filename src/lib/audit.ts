import { Prisma } from '@/generated/prisma';
import { prisma } from './prisma';

type DbClient = Prisma.TransactionClient | typeof prisma;

export async function writeAuditLog(
  db: DbClient,
  entry: {
    actorId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    details?: Record<string, unknown> | string | null;
  }
): Promise<void> {
  try {
    const detailsStr =
      typeof entry.details === 'string'
        ? entry.details
        : entry.details
          ? JSON.stringify(entry.details)
          : null;

    await db.auditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        details: detailsStr ? detailsStr.slice(0, 2000) : null,
      },
    });
  } catch (err) {
    console.error('Failed to write AuditLog:', err);
  }
}
