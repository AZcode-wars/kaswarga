import { TopupChannel, TopupStatus } from '@/generated/prisma';
import { prisma } from './prisma';
import {
  getMidtransTransactionStatus,
  getPaymentGatewayMode,
} from './payment-gateway';
import {
  applyTopupStatusTransition,
  logPaymentWebhookEvent,
} from './webhook-processor';

const DEFAULT_EXPIRY_MS = 15 * 60 * 1000;
const STALE_PENDING_THRESHOLD_MS = 2 * 60 * 1000;

export interface ReconcileSingleResult {
  id: string;
  previousStatus: TopupStatus;
  newStatus: TopupStatus;
  activeBalance?: number;
  changed: boolean;
  reason: string;
}

export async function reconcileTopupTransaction(
  trxId: string
): Promise<ReconcileSingleResult | null> {
  const trx = await prisma.topupTransaction.findUnique({
    where: { id: trxId },
    include: {
      house: { select: { activeBalance: true } },
    },
  });

  if (!trx) return null;

  if (trx.status !== TopupStatus.PENDING || trx.channel !== TopupChannel.QRIS_PG) {
    return {
      id: trx.id,
      previousStatus: trx.status,
      newStatus: trx.status,
      activeBalance: trx.house.activeBalance,
      changed: false,
      reason: 'already_finalized',
    };
  }

  const mode = getPaymentGatewayMode();
  const effectiveExpiryMs = trx.expiresAt
    ? trx.expiresAt.getTime()
    : trx.createdAt.getTime() + DEFAULT_EXPIRY_MS;
  const isPastExpiry = Date.now() > effectiveExpiryMs;

  if (mode === 'MOCK') {
    if (isPastExpiry) {
      await applyTopupStatusTransition({
        lookupById: trx.id,
        lookupByPgRef: null,
        expectedGrossAmount: null,
        targetStatus: 'EXPIRED',
      });
      await logPaymentWebhookEvent({
        provider: 'RECONCILE',
        orderId: trx.id,
        pgReference: trx.pgReference,
        eventStatus: 'mock_expired',
        signatureValid: true,
        httpStatus: 200,
        payload: JSON.stringify({ id: trx.id, mode, reason: 'past_expiry' }),
      });
      return {
        id: trx.id,
        previousStatus: TopupStatus.PENDING,
        newStatus: TopupStatus.EXPIRED,
        activeBalance: trx.house.activeBalance,
        changed: true,
        reason: 'mock_expired',
      };
    }

    return {
      id: trx.id,
      previousStatus: TopupStatus.PENDING,
      newStatus: TopupStatus.PENDING,
      activeBalance: trx.house.activeBalance,
      changed: false,
      reason: 'still_pending',
    };
  }

  const statusResp = await getMidtransTransactionStatus(trx.id);

  let targetStatus: 'PAID' | 'EXPIRED' | 'PENDING' = 'PENDING';
  let reason = 'still_pending';

  if (!statusResp.found) {
    if (isPastExpiry) {
      targetStatus = 'EXPIRED';
      reason = 'midtrans_404_expired';
    }
  } else {
    const txStatus = statusResp.transactionStatus ?? '';
    const fraudStatus = statusResp.fraudStatus ?? '';

    if (
      txStatus === 'settlement' ||
      (txStatus === 'capture' && (!fraudStatus || fraudStatus === 'accept'))
    ) {
      targetStatus = 'PAID';
      reason = `midtrans_${txStatus}`;
    } else if (
      txStatus === 'expire' ||
      txStatus === 'cancel' ||
      txStatus === 'deny'
    ) {
      targetStatus = 'EXPIRED';
      reason = `midtrans_${txStatus}`;
    } else if (isPastExpiry) {
      targetStatus = 'EXPIRED';
      reason = 'past_expiry';
    }
  }

  if (targetStatus === 'PENDING') {
    return {
      id: trx.id,
      previousStatus: TopupStatus.PENDING,
      newStatus: TopupStatus.PENDING,
      activeBalance: trx.house.activeBalance,
      changed: false,
      reason,
    };
  }

  const transition = await applyTopupStatusTransition({
    lookupById: trx.id,
    lookupByPgRef: null,
    expectedGrossAmount:
      targetStatus === 'PAID' ? statusResp.grossAmount : null,
    targetStatus,
  });

  await logPaymentWebhookEvent({
    provider: 'RECONCILE',
    orderId: trx.id,
    pgReference: statusResp.transactionId ?? trx.pgReference,
    eventStatus: statusResp.transactionStatus ?? reason,
    signatureValid: true,
    httpStatus: transition.httpStatus,
    errorMessage:
      typeof transition.body.error === 'string'
        ? transition.body.error
        : null,
    payload: JSON.stringify({
      reason,
      statusResp: statusResp.raw,
    }),
  });

  const newStatus =
    transition.httpStatus === 200 &&
    (transition.body.status === 'PAID' || transition.body.status === 'EXPIRED')
      ? (transition.body.status as TopupStatus)
      : TopupStatus.PENDING;

  return {
    id: trx.id,
    previousStatus: TopupStatus.PENDING,
    newStatus,
    activeBalance:
      typeof transition.body.activeBalance === 'number'
        ? transition.body.activeBalance
        : trx.house.activeBalance,
    changed: newStatus !== TopupStatus.PENDING,
    reason,
  };
}

export async function reconcilePendingTopups(limit = 50): Promise<{
  checked: number;
  settled: number;
  expired: number;
  errors: number;
}> {
  const cutoff = new Date(Date.now() - STALE_PENDING_THRESHOLD_MS);

  const pendingList = await prisma.topupTransaction.findMany({
    where: {
      channel: TopupChannel.QRIS_PG,
      status: TopupStatus.PENDING,
      createdAt: { lt: cutoff },
    },
    orderBy: { createdAt: 'asc' },
    take: limit,
    select: { id: true },
  });

  let settled = 0;
  let expired = 0;
  let errors = 0;

  for (const row of pendingList) {
    try {
      const result = await reconcileTopupTransaction(row.id);
      if (result?.newStatus === TopupStatus.PAID) settled++;
      else if (result?.newStatus === TopupStatus.EXPIRED) expired++;
    } catch (err) {
      errors++;
      console.error(`Reconcile error for topup ${row.id}:`, err);
    }
  }

  return {
    checked: pendingList.length,
    settled,
    expired,
    errors,
  };
}
