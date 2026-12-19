import crypto from 'crypto';

export type PaymentGatewayMode = 'MOCK' | 'MIDTRANS_SANDBOX' | 'MIDTRANS_PRODUCTION';

export interface CreateQrisChargeInput {
  merchantRef: string;
  amount: number;
  customerName: string;
  customerPhone: string;
}

export interface CreateQrisChargeResult {
  pgReference: string;
  qrString: string | null;
  qrUrl: string | null;
  expiresAt: string;
  mode: PaymentGatewayMode;
}

export interface MidtransTransactionStatusResult {
  found: boolean;
  statusCode: string | null;
  transactionStatus: string | null;
  fraudStatus: string | null;
  grossAmount: number | null;
  transactionId: string | null;
  raw: Record<string, unknown>;
}

export const DEFAULT_QRIS_MDR_RATE = 0.007;

export function getQrisMdrRate(): number {
  const raw = (process.env.MIDTRANS_QRIS_MDR_RATE || '').trim();
  if (!raw) return DEFAULT_QRIS_MDR_RATE;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 0.1) {
    return DEFAULT_QRIS_MDR_RATE;
  }
  return parsed;
}

export function calculateQrisPgFee(
  grossAmount: number,
  mode: PaymentGatewayMode = getPaymentGatewayMode()
): { grossAmount: number; pgFee: number; netAmount: number } {
  // Pada mode MOCK biaya 0, sedangkan di SANDBOX/PRODUCTION hitung MDR 0.7% (ditanggung RT)
  const rate = mode === 'MOCK' ? 0 : getQrisMdrRate();
  const pgFee = Math.round(grossAmount * rate);
  return {
    grossAmount,
    pgFee,
    netAmount: Math.max(0, grossAmount - pgFee),
  };
}

export function isVercelProduction(): boolean {
  return process.env.VERCEL_ENV === 'production';
}

export function getPaymentGatewayMode(): PaymentGatewayMode {
  const rawMode = (
    process.env.MIDTRANS_MODE ||
    process.env.TRIPAY_MODE ||
    ''
  )
    .trim()
    .toUpperCase();

  if (rawMode === 'PRODUCTION' || rawMode === 'MIDTRANS_PRODUCTION') {
    return 'MIDTRANS_PRODUCTION';
  }
  if (rawMode === 'SANDBOX' || rawMode === 'MIDTRANS_SANDBOX') {
    return 'MIDTRANS_SANDBOX';
  }

  if (isVercelProduction()) {
    throw new Error(
      'MIDTRANS_MODE wajib diset ke PRODUCTION atau SANDBOX di Vercel Production (mode MOCK dilarang).'
    );
  }

  return 'MOCK';
}

export function getMidtransServerKey(): string {
  return (process.env.MIDTRANS_SERVER_KEY || '').trim();
}

export function getMidtransSignatureKey(): string {
  return (
    process.env.MIDTRANS_SIGNATURE_KEY ||
    process.env.MIDTRANS_SERVER_KEY ||
    ''
  ).trim();
}

export function getMockWebhookSecret(): string {
  const secret = (
    process.env.PAYMENT_WEBHOOK_SECRET ||
    process.env.MIDTRANS_SERVER_KEY ||
    ''
  ).trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'PAYMENT_WEBHOOK_SECRET wajib diisi jika menggunakan mode MOCK di environment production.'
      );
    }
    return 'kaswarga-mock-webhook-secret';
  }
  return secret;
}

export function signMockWebhookPayload(rawBody: string): string {
  return crypto
    .createHmac('sha256', getMockWebhookSecret())
    .update(rawBody)
    .digest('hex');
}

export function verifyMockWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader) return false;
  const expected = signMockWebhookPayload(rawBody);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(signatureHeader, 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
}): boolean {
  const signatureSecret = getMidtransSignatureKey();
  if (!signatureSecret || !params.signatureKey) return false;

  const raw = `${params.orderId}${params.statusCode}${params.grossAmount}${signatureSecret}`;
  const expected = crypto.createHash('sha512').update(raw).digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(params.signatureKey.toLowerCase(), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function createDynamicQrisCharge(
  input: CreateQrisChargeInput
): Promise<CreateQrisChargeResult> {
  const mode = getPaymentGatewayMode();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  if (mode === 'MOCK') {
    const pgReference = `MOCK-QRIS-${input.merchantRef}`;
    const qrString = `00020101021226580014ID.KASWARGA.MOCK0118${pgReference}520454995303360540${input.amount}5802ID5908KASWARGA6304MOCK`;
    return {
      pgReference,
      qrString,
      qrUrl: null,
      expiresAt,
      mode: 'MOCK',
    };
  }

  const serverKey = getMidtransServerKey();
  if (!serverKey) {
    throw new Error(
      'MIDTRANS_SERVER_KEY belum diisi di environment variables.'
    );
  }

  const baseUrl =
    mode === 'MIDTRANS_PRODUCTION'
      ? 'https://api.midtrans.com'
      : 'https://api.sandbox.midtrans.com';

  const authHeader = Buffer.from(`${serverKey}:`).toString('base64');

  const response = await fetch(`${baseUrl}/v2/charge`, {
    method: 'POST',
    signal: AbortSignal.timeout(15_000),
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Basic ${authHeader}`,
    },
    body: JSON.stringify({
      payment_type: 'qris',
      transaction_details: {
        order_id: input.merchantRef,
        gross_amount: input.amount,
      },
      customer_details: {
        first_name: input.customerName,
        phone: input.customerPhone,
      },
      qris: {
        acquirer: 'gopay',
      },
    }),
  });

  const data = await response.json();
  if (!response.ok || (data.status_code && !String(data.status_code).startsWith('20'))) {
    throw new Error(
      data.status_message || 'Midtrans menolak pembuatan transaksi QRIS.'
    );
  }

  const qrAction = Array.isArray(data.actions)
    ? data.actions.find((a: { name?: string; url?: string }) => a.name === 'generate-qr-code')
    : null;

  return {
    pgReference: String(data.transaction_id || input.merchantRef),
    qrString: data.qr_string ? String(data.qr_string) : null,
    qrUrl: qrAction?.url ? String(qrAction.url) : null,
    expiresAt: data.expiry_time ? new Date(data.expiry_time).toISOString() : expiresAt,
    mode,
  };
}

export async function getMidtransTransactionStatus(
  orderId: string
): Promise<MidtransTransactionStatusResult> {
  const mode = getPaymentGatewayMode();
  if (mode === 'MOCK') {
    throw new Error('Status check API Midtrans tidak tersedia di mode MOCK.');
  }

  const serverKey = getMidtransServerKey();
  if (!serverKey) {
    throw new Error(
      'MIDTRANS_SERVER_KEY belum diisi di environment variables.'
    );
  }

  const baseUrl =
    mode === 'MIDTRANS_PRODUCTION'
      ? 'https://api.midtrans.com'
      : 'https://api.sandbox.midtrans.com';

  const authHeader = Buffer.from(`${serverKey}:`).toString('base64');

  const response = await fetch(
    `${baseUrl}/v2/${encodeURIComponent(orderId)}/status`,
    {
      method: 'GET',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Accept: 'application/json',
        Authorization: `Basic ${authHeader}`,
      },
    }
  );

  const data = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;

  if (response.status === 404 || String(data.status_code ?? '') === '404') {
    return {
      found: false,
      statusCode: String(data.status_code ?? '404'),
      transactionStatus: null,
      fraudStatus: null,
      grossAmount: null,
      transactionId: null,
      raw: data,
    };
  }

  if (!response.ok) {
    throw new Error(
      String(
        data.status_message || 'Midtrans gagal mengembalikan status transaksi.'
      )
    );
  }

  const parsedGross = Number(data.gross_amount);
  return {
    found: true,
    statusCode: data.status_code ? String(data.status_code) : null,
    transactionStatus: data.transaction_status
      ? String(data.transaction_status).toLowerCase()
      : null,
    fraudStatus: data.fraud_status
      ? String(data.fraud_status).toLowerCase()
      : null,
    grossAmount: Number.isFinite(parsedGross) ? Math.round(parsedGross) : null,
    transactionId: data.transaction_id ? String(data.transaction_id) : null,
    raw: data,
  };
}
