import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import {
  getPaymentGatewayMode,
  isVercelProduction,
  signMockWebhookPayload,
} from '@/lib/payment-gateway';
import { processPaymentWebhook } from '@/lib/webhook-processor';

export async function POST(req: Request) {
  if (isVercelProduction() || getPaymentGatewayMode() !== 'MOCK') {
    return NextResponse.json(
      { error: 'Simulasi hanya tersedia di mode MOCK.' },
      { status: 403 }
    );
  }

  const session = await getSession();
  if (!session || !session.houseId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const transactionId = String(body.transactionId ?? '').trim();

  const trx = await prisma.topupTransaction.findUnique({
    where: { id: transactionId },
  });

  if (!trx || trx.houseId !== session.houseId || !trx.pgReference) {
    return NextResponse.json(
      { error: 'Transaksi tidak ditemukan.' },
      { status: 404 }
    );
  }

  const webhookBody = JSON.stringify({
    reference: trx.pgReference,
    merchant_ref: trx.id,
    status: 'PAID',
  });
  const signature = signMockWebhookPayload(webhookBody);

  const result = await processPaymentWebhook(webhookBody, signature);
  return NextResponse.json(result.body, { status: result.httpStatus });
}
