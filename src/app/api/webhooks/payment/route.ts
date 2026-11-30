import { NextResponse } from 'next/server';
import { processPaymentWebhook } from '@/lib/webhook-processor';

export async function GET() {
  return NextResponse.json({ status: 'ok' }, { status: 200 });
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-callback-signature');
  const result = await processPaymentWebhook(rawBody, signature);
  return NextResponse.json(result.body, { status: result.httpStatus });
}
