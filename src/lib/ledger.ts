import {
  LedgerType,
  PayoutStatus,
  Prisma,
  SourceBucket,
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
    withdrawableDigitalPg: number;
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
    pendingPayoutPg: number;
    pgFee: number;
  };
}

export async function getKasSummary(db: DbClient = prisma): Promise<KasSummary> {
  const patrolDate = getPatrolDateWIB();
  const dayOfWeek = getPatrolDayOfWeekWIB();
  const dayName = DAY_NAMES_ID[dayOfWeek] ?? '';

  const [
    housesAgg,
    ledgerGroups,
    pendingPayoutAgg,
    scheduledRows,
    patrolLogRows,
  ] = await Promise.all([
    db.house.aggregate({
      _sum: {
        activeBalance: true,
        pgBalance: true,
        cashBalance: true,
      },
    }),
    db.kasLedger.groupBy({
      by: ['type', 'sourceBucket'],
      _sum: { amount: true },
    }),
    db.payoutRequest.aggregate({
      where: {
        status: { in: [PayoutStatus.REQUESTED, PayoutStatus.PROCESSING] },
      },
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
  const pgFee = sumFor(LedgerType.PG_FEE, SourceBucket.DIGITAL_PG);
  const pendingPayoutPg = pendingPayoutAgg._sum.amount ?? 0;

  // Atribusi langsung per rumah (tidak lagi mengurangkan pool global)
  const uncollectedDigitalPg = housesAgg._sum.pgBalance ?? 0;
  const uncollectedCashHand = housesAgg._sum.cashBalance ?? 0;
  const totalHouseBalance = housesAgg._sum.activeBalance ?? 0;

  // Saldo Kas RT Sah di PG sudah dikurangi biaya MDR PG yang ditanggung RT
  const availableDigitalPg = inJimpitanPg - outExpensePg - payoutPg - pgFee;
  const withdrawableDigitalPg = Math.max(0, availableDigitalPg - pendingPayoutPg);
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
      withdrawableDigitalPg,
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
      pendingPayoutPg,
      pgFee,
    },
  };
}
