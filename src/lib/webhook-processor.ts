import { TopupStatus } from '@/generated/prisma';
import { prisma } from './prisma';
import {
  getPaymentGatewayMode,
  verifyMidtransSignature,
  verifyMockWebhookSignature,
} from './payment-gateway';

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
    return {
      httpStatus: 400,
      body: { error: 'Invalid JSON payload' },
    };
  }

  const isMidtransPayload = Boolean(parsed.signature_key && parsed.order_id);

  let lookupById: string | null = null;
  let lookupByPgRef: string | null = null;
  let expectedGrossAmount: number | null = null;
  let targetStatus: 'PAID' | 'EXPIRED' | 'PENDING' = 'PENDING';

  if (isMidtransPayload) {
    const valid = verifyMidtransSignature({
      orderId: String(parsed.order_id ?? ''),
      statusCode: String(parsed.status_code ?? ''),
      grossAmount: String(parsed.gross_amount ?? ''),
      signatureKey: String(parsed.signature_key ?? ''),
    });

    if (!valid) {
      return {
        httpStatus: 403,
        body: { error: 'Invalid Midtrans signature_key' },
      };
    }

    if (String(parsed.order_id).startsWith('payment_notif_test_')) {
      return {
        httpStatus: 200,
        body: { success: true, test: true },
      };
    }

    lookupById = String(parsed.order_id);
    const parsedGross = Number(parsed.gross_amount);
    if (!Number.isFinite(parsedGross) || parsedGross <= 0) {
      return {
        httpStatus: 400,
        body: { error: 'Invalid gross_amount' },
      };
    }
    expectedGrossAmount = Math.round(parsedGross);
    const txStatus = String(parsed.transaction_status ?? '').toLowerCase();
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
      return {
        httpStatus: 403,
        body: { error: 'Invalid webhook payload for live mode' },
      };
    }

    if (!verifyMockWebhookSignature(rawBody, mockSignatureHeader)) {
      return {
        httpStatus: 403,
        body: { error: 'Invalid webhook signature' },
      };
    }

    lookupByPgRef = String(parsed.reference ?? '').trim() || null;
    lookupById = String(parsed.merchant_ref ?? '').trim() || null;
    const mockStatus = String(parsed.status ?? '').toUpperCase();
    if (mockStatus === 'PAID') targetStatus = 'PAID';
    else if (mockStatus === 'EXPIRED' || mockStatus === 'FAILED') {
      targetStatus = 'EXPIRED';
    }
  }

  if (!lookupById && !lookupByPgRef) {
    return {
      httpStatus: 400,
      body: { error: 'Missing order reference' },
    };
  }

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

    // Tolak jika nominal webhook Midtrans tidak cocok dengan nominal transaksi di DB
    if (expectedGrossAmount !== null && expectedGrossAmount !== trx.amount) {
      return {
        httpStatus: 400,
        body: { error: 'gross_amount mismatch' },
      };
    }

    // Idempotency guardrail: jangan tambah saldo 2x jika sudah PAID
    if (trx.status === TopupStatus.PAID) {
      return {
        httpStatus: 200,
        body: { success: true, idempotent: true, status: 'PAID' },
      };
    }

    if (targetStatus === 'PAID') {
      const paidAt = new Date();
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

      const house = await tx.house.update({
        where: { id: trx.houseId },
        data: {
          activeBalance: { increment: trx.amount },
        },
      });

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

  return result;
}
