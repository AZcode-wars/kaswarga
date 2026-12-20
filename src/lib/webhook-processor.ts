import { after } from 'next/server';
import {
  LedgerType,
  SourceBucket,
  TopupChannel,
  TopupStatus,
} from '@/generated/prisma';
import { prisma } from './prisma';
import {
  getPaymentGatewayMode,
  verifyMidtransSignature,
  verifyMockWebhookSignature,
} from './payment-gateway';
import { isHouseLowBalance, sendPushToHouse } from './push';

export interface WebhookProcessResult {
  httpStatus: number;
  body: Record<string, unknown>;
}

interface MidtransWebhookPayload {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
  transaction_status?: string;
  fraud_status?: string;
  transaction_id?: string;
}

interface MockWebhookPayload {
  reference?: string;
  merchant_ref?: string;
  status?: string;
}

const MAX_LOG_PAYLOAD_CHARS = 8_000;

export async function logPaymentWebhookEvent(entry: {
  provider: string;
  orderId?: string | null;
  pgReference?: string | null;
  eventStatus?: string | null;
  signatureValid: boolean;
  httpStatus: number;
  errorMessage?: string | null;
  payload: string;
}): Promise<void> {
  try {
    await prisma.paymentWebhookLog.create({
      data: {
        provider: entry.provider,
        orderId: entry.orderId ?? null,
        pgReference: entry.pgReference ?? null,
        eventStatus: entry.eventStatus ?? null,
        signatureValid: entry.signatureValid,
        httpStatus: entry.httpStatus,
        errorMessage: entry.errorMessage ?? null,
        payload: entry.payload.slice(0, MAX_LOG_PAYLOAD_CHARS),
      },
    });
  } catch (err) {
    // Audit log tidak boleh menggagalkan proses settlement pembayaran
    console.error('Failed to write PaymentWebhookLog:', err);
  }
}

export async function applyTopupStatusTransition(params: {
  lookupById: string | null;
  lookupByPgRef: string | null;
  expectedGrossAmount: number | null;
  targetStatus: 'PAID' | 'EXPIRED' | 'PENDING';
}): Promise<WebhookProcessResult> {
  const { lookupById, lookupByPgRef, expectedGrossAmount, targetStatus } = params;

  const paidNotifyRef: {
    value: {
      houseId: string;
      houseNumber: string;
      amount: number;
      activeBalance: number;
      trxId: string;
    } | null;
  } = { value: null };

  const result = await prisma.$transaction(async (tx) => {
    const trx = lookupById
      ? await tx.topupTransaction.findUnique({ where: { id: lookupById } })
      : await tx.topupTransaction.findUnique({
          where: { pgReference: lookupByPgRef! },
        });

    if (!trx) {
      return {
        httpStatus: 404,
        body: { error: 'Transaction not found' },
      };
    }

    const expectedAmount = trx.grossAmount > 0 ? trx.grossAmount : trx.amount;
    if (expectedGrossAmount !== null && expectedGrossAmount !== expectedAmount) {
      return {
        httpStatus: 400,
        body: { error: 'gross_amount mismatch' },
      };
    }

    if (trx.status === TopupStatus.PAID) {
      return {
        httpStatus: 200,
        body: { success: true, idempotent: true, status: 'PAID' },
      };
    }

    if (targetStatus === 'PAID') {
      const paidAt = new Date();
      // Advisory lock agar pencatatan PG_FEE dan saldo tetap konsisten saat konkuren
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(742001)`;

      // Atomic conditional update: hanya 1 worker konkuren yang boleh klaim PAID
      const claimed = await tx.topupTransaction.updateMany({
        where: {
          id: trx.id,
          status: { not: TopupStatus.PAID },
        },
        data: {
          status: TopupStatus.PAID,
          paidAt,
        },
      });

      if (claimed.count === 0) {
        return {
          httpStatus: 200,
          body: { success: true, idempotent: true, status: 'PAID' },
        };
      }

      const isQrisPg = trx.channel === TopupChannel.QRIS_PG;
      const house = await tx.house.update({
        where: { id: trx.houseId },
        data: {
          activeBalance: { increment: trx.amount },
          ...(isQrisPg
            ? { pgBalance: { increment: trx.amount } }
            : { cashBalance: { increment: trx.amount } }),
        },
      });

      if (!isHouseLowBalance(house.activeBalance, house.dailyRate)) {
        await tx.house.update({
          where: { id: trx.houseId },
          data: { lastLowBalanceNotifAt: null },
        });
      }

      // Catat biaya MDR PG (ditanggung RT dari bucket DIGITAL_PG) jika > 0
      if (isQrisPg && trx.pgFee > 0) {
        await tx.kasLedger.create({
          data: {
            type: LedgerType.PG_FEE,
            sourceBucket: SourceBucket.DIGITAL_PG,
            amount: trx.pgFee,
            description: `Biaya MDR QRIS top-up ${house.houseNumber} (ref ${trx.id.slice(-8)})`,
            recordedById: trx.createdById,
          },
        });
      }

      paidNotifyRef.value = {
        houseId: trx.houseId,
        houseNumber: house.houseNumber,
        amount: trx.amount,
        activeBalance: house.activeBalance,
        trxId: trx.id,
      };

      return {
        httpStatus: 200,
        body: {
          success: true,
          status: 'PAID',
          activeBalance: house.activeBalance,
        },
      };
    }

    if (targetStatus === 'EXPIRED') {
      await tx.topupTransaction.updateMany({
        where: {
          id: trx.id,
          status: TopupStatus.PENDING,
        },
        data: { status: TopupStatus.EXPIRED },
      });
      return {
        httpStatus: 200,
        body: { success: true, status: 'EXPIRED' },
      };
    }

    return {
      httpStatus: 200,
      body: { success: true, status: trx.status },
    };
  });

  const info = paidNotifyRef.value;
  if (info) {
    after(async () => {
      try {
        await sendPushToHouse(info.houseId, {
          title: `Top-Up QRIS ${info.houseNumber} Berhasil`,
          body: `Saldo bertambah Rp ${info.amount.toLocaleString('id-ID')}. Saldo aktif: Rp ${info.activeBalance.toLocaleString('id-ID')}.`,
          url: '/warga',
          tag: `topup-${info.trxId}`,
        });
      } catch (err) {
        console.error('Push notification error (topup paid):', err);
      }
    });
  }

  return result;
}

export async function processPaymentWebhook(
  rawBody: string,
  mockSignatureHeader: string | null
): Promise<WebhookProcessResult> {
  if (!rawBody || !rawBody.trim()) {
    return {
      httpStatus: 200,
      body: { success: true, ping: true },
    };
  }

  let parsed: MidtransWebhookPayload & MockWebhookPayload;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    await logPaymentWebhookEvent({
      provider: 'UNKNOWN',
      signatureValid: false,
      httpStatus: 400,
      errorMessage: 'Invalid JSON payload',
      payload: rawBody,
    });
    return {
      httpStatus: 400,
      body: { error: 'Invalid JSON payload' },
    };
  }

  const isMidtransPayload = Boolean(parsed.signature_key && parsed.order_id);
  const provider = isMidtransPayload ? 'MIDTRANS' : 'MOCK';

  let lookupById: string | null = null;
  let lookupByPgRef: string | null = null;
  let expectedGrossAmount: number | null = null;
  let eventStatus: string | null = null;
  let targetStatus: 'PAID' | 'EXPIRED' | 'PENDING' = 'PENDING';

  if (isMidtransPayload) {
    lookupById = String(parsed.order_id);
    lookupByPgRef = parsed.transaction_id ? String(parsed.transaction_id) : null;
    eventStatus = parsed.transaction_status
      ? String(parsed.transaction_status).toLowerCase()
      : null;

    const valid = verifyMidtransSignature({
      orderId: String(parsed.order_id ?? ''),
      statusCode: String(parsed.status_code ?? ''),
      grossAmount: String(parsed.gross_amount ?? ''),
      signatureKey: String(parsed.signature_key ?? ''),
    });

    if (!valid) {
      await logPaymentWebhookEvent({
        provider,
        orderId: lookupById,
        pgReference: lookupByPgRef,
        eventStatus,
        signatureValid: false,
        httpStatus: 403,
        errorMessage: 'Invalid Midtrans signature_key',
        payload: rawBody,
      });
      return {
        httpStatus: 403,
        body: { error: 'Invalid Midtrans signature_key' },
      };
    }

    if (lookupById.startsWith('payment_notif_test_')) {
      await logPaymentWebhookEvent({
        provider,
        orderId: lookupById,
        pgReference: lookupByPgRef,
        eventStatus,
        signatureValid: true,
        httpStatus: 200,
        errorMessage: null,
        payload: rawBody,
      });
      return {
        httpStatus: 200,
        body: { success: true, test: true },
      };
    }

    const parsedGross = Number(parsed.gross_amount);
    if (!Number.isFinite(parsedGross) || parsedGross <= 0) {
      await logPaymentWebhookEvent({
        provider,
        orderId: lookupById,
        pgReference: lookupByPgRef,
        eventStatus,
        signatureValid: true,
        httpStatus: 400,
        errorMessage: 'Invalid gross_amount',
        payload: rawBody,
      });
      return {
        httpStatus: 400,
        body: { error: 'Invalid gross_amount' },
      };
    }
    expectedGrossAmount = Math.round(parsedGross);
    const txStatus = eventStatus ?? '';
    const fraudStatus = String(parsed.fraud_status ?? '').toLowerCase();

    if (
      txStatus === 'settlement' ||
      (txStatus === 'capture' && (!fraudStatus || fraudStatus === 'accept'))
    ) {
      targetStatus = 'PAID';
    } else if (
      txStatus === 'expire' ||
      txStatus === 'cancel' ||
      txStatus === 'deny'
    ) {
      targetStatus = 'EXPIRED';
    }
  } else {
    if (getPaymentGatewayMode() !== 'MOCK') {
      await logPaymentWebhookEvent({
        provider,
        orderId: parsed.merchant_ref ? String(parsed.merchant_ref) : null,
        pgReference: parsed.reference ? String(parsed.reference) : null,
        eventStatus: parsed.status ? String(parsed.status) : null,
        signatureValid: false,
        httpStatus: 403,
        errorMessage: 'Invalid webhook payload for live mode',
        payload: rawBody,
      });
      return {
        httpStatus: 403,
        body: { error: 'Invalid webhook payload for live mode' },
      };
    }

    if (!verifyMockWebhookSignature(rawBody, mockSignatureHeader)) {
      await logPaymentWebhookEvent({
        provider,
        orderId: parsed.merchant_ref ? String(parsed.merchant_ref) : null,
        pgReference: parsed.reference ? String(parsed.reference) : null,
        eventStatus: parsed.status ? String(parsed.status) : null,
        signatureValid: false,
        httpStatus: 403,
        errorMessage: 'Invalid webhook signature',
        payload: rawBody,
      });
      return {
        httpStatus: 403,
        body: { error: 'Invalid webhook signature' },
      };
    }

    lookupByPgRef = String(parsed.reference ?? '').trim() || null;
    lookupById = String(parsed.merchant_ref ?? '').trim() || null;
    const mockStatus = String(parsed.status ?? '').toUpperCase();
    eventStatus = mockStatus || null;
    if (mockStatus === 'PAID') targetStatus = 'PAID';
    else if (mockStatus === 'EXPIRED' || mockStatus === 'FAILED') {
      targetStatus = 'EXPIRED';
    }
  }

  if (!lookupById && !lookupByPgRef) {
    await logPaymentWebhookEvent({
      provider,
      signatureValid: true,
      httpStatus: 400,
      errorMessage: 'Missing order reference',
      payload: rawBody,
    });
    return {
      httpStatus: 400,
      body: { error: 'Missing order reference' },
    };
  }

  const result = await applyTopupStatusTransition({
    lookupById,
    lookupByPgRef,
    expectedGrossAmount,
    targetStatus,
  });

  await logPaymentWebhookEvent({
    provider,
    orderId: lookupById,
    pgReference: lookupByPgRef,
    eventStatus,
    signatureValid: true,
    httpStatus: result.httpStatus,
    errorMessage:
      typeof result.body.error === 'string' ? result.body.error : null,
    payload: rawBody,
  });

  return result;
}
