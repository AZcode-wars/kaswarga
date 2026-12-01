import {
  LedgerType,
  Prisma,
  SourceBucket,
  TopupChannel,
  TopupStatus,
} from '@/generated/prisma';
import { prisma } from './prisma';
import {
  DAY_NAMES_ID,
  formatDateISO,
  getPatrolDateWIB,
  getPatrolDayOfWeekWIB,
} from './patrol-date';

type DbClient = Prisma.TransactionClient | typeof prisma;

export interface KasSummary {
  uncollected: {
    total: number;
    digitalPg: number;
    cashHand: number;
  };
  availableKas: {
    total: number;
    digitalPg: number;
    cashHand: number;
  };
  tonightPatrol: {
    amount: number;
    scannedHouses: number;
    dayName: string;
    patrolDate: string;
    scheduledUsers: {
      id: string;
      name: string;
      houseNumber: string | null;
    }[];
    scannedLogs: {
      id: string;
      houseNumber: string;
      ownerName: string;
      amountCollected: number;
      scannedAt: string;
      notes: string | null;
      patrolUserName: string;
    }[];
  };
  totals: {
    inJimpitanPg: number;
    inJimpitanCash: number;
    outExpensePg: number;
    outExpenseCash: number;
    payoutPg: number;
  };
}

export async function getKasSummary(db: DbClient = prisma): Promise<KasSummary> {
  const patrolDate = getPatrolDateWIB();
  const dayOfWeek = getPatrolDayOfWeekWIB();
  const dayName = DAY_NAMES_ID[dayOfWeek] ?? '';

  const [housesAgg, pgTopupAgg, ledgerGroups, scheduledRows, patrolLogRows] =
    await Promise.all([
      db.house.aggregate({ _sum: { activeBalance: true } }),
      db.topupTransaction.aggregate({
        where: {
          channel: TopupChannel.QRIS_PG,
          status: TopupStatus.PAID,
        },
        _sum: { amount: true },
      }),
      db.kasLedger.groupBy({
        by: ['type', 'sourceBucket'],
        _sum: { amount: true },
      }),
      db.patrolSchedule.findMany({
        where: { dayOfWeek },
        orderBy: { createdAt: 'asc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              house: { select: { houseNumber: true } },
            },
          },
        },
      }),
      db.patrolLog.findMany({
        where: { patrolDate },
        orderBy: { scannedAt: 'desc' },
        include: {
          house: { select: { houseNumber: true, ownerName: true } },
          patrolUser: { select: { name: true } },
        },
      }),
    ]);

  const sumFor = (type: LedgerType, bucket: SourceBucket): number => {
    const found = ledgerGroups.find(
      (g) => g.type === type && g.sourceBucket === bucket
    );
    return found?._sum.amount ?? 0;
  };

  const inJimpitanPg = sumFor(LedgerType.IN_JIMPITAN, SourceBucket.DIGITAL_PG);
  const inJimpitanCash = sumFor(LedgerType.IN_JIMPITAN, SourceBucket.CASH_HAND);
  const outExpensePg = sumFor(LedgerType.OUT_EXPENSE, SourceBucket.DIGITAL_PG);
  const outExpenseCash = sumFor(LedgerType.OUT_EXPENSE, SourceBucket.CASH_HAND);
  const payoutPg = sumFor(LedgerType.PAYOUT_PG, SourceBucket.DIGITAL_PG);

  const totalHouseBalance = housesAgg._sum.activeBalance ?? 0;
  const pgTopupPaid = pgTopupAgg._sum.amount ?? 0;

  const uncollectedDigitalPg = Math.max(0, pgTopupPaid - inJimpitanPg);
  const uncollectedCashHand = Math.max(
    0,
    totalHouseBalance - uncollectedDigitalPg
  );

  const availableDigitalPg = inJimpitanPg - outExpensePg - payoutPg;
  const availableCashHand = inJimpitanCash - outExpenseCash;

  return {
    uncollected: {
      total: totalHouseBalance,
      digitalPg: uncollectedDigitalPg,
      cashHand: uncollectedCashHand,
    },
    availableKas: {
      total: availableDigitalPg + availableCashHand,
      digitalPg: availableDigitalPg,
      cashHand: availableCashHand,
    },
    tonightPatrol: {
      amount: patrolLogRows.reduce((acc, r) => acc + r.amountCollected, 0),
      scannedHouses: patrolLogRows.length,
      dayName,
      patrolDate: formatDateISO(patrolDate),
      scheduledUsers: scheduledRows.map((s) => ({
        id: s.user.id,
        name: s.user.name,
        houseNumber: s.user.house?.houseNumber ?? null,
      })),
      scannedLogs: patrolLogRows.map((l) => ({
        id: l.id,
        houseNumber: l.house.houseNumber,
        ownerName: l.house.ownerName,
        amountCollected: l.amountCollected,
        scannedAt: l.scannedAt.toISOString(),
        notes: l.notes,
        patrolUserName: l.patrolUser.name,
      })),
    },
    totals: {
      inJimpitanPg,
      inJimpitanCash,
      outExpensePg,
      outExpenseCash,
      payoutPg,
    },
  };
}
