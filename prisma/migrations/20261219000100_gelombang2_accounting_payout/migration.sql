-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('REQUESTED', 'PROCESSING', 'SETTLED', 'FAILED');

-- AlterEnum
ALTER TYPE "LedgerType" ADD VALUE 'PG_FEE';

-- AlterTable
ALTER TABLE "houses" ADD COLUMN     "cash_balance" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "pg_balance" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "topup_transactions" ADD COLUMN     "expires_at" TIMESTAMP(3),
ADD COLUMN     "gross_amount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "idempotency_key" TEXT,
ADD COLUMN     "net_amount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "pg_fee" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "qr_string" TEXT,
ADD COLUMN     "qr_url" TEXT;

-- Backfill existing topup_transactions amounts (historical pg_fee stays 0)
UPDATE "topup_transactions"
SET
  "gross_amount" = "amount",
  "net_amount" = "amount"
WHERE "gross_amount" = 0 AND "net_amount" = 0 AND "amount" > 0;

-- Backfill existing houses pg_balance & cash_balance so pg_balance + cash_balance = active_balance
WITH house_pg AS (
  SELECT "house_id", COALESCE(SUM("amount"), 0) AS pg_paid
  FROM "topup_transactions"
  WHERE "channel" = 'QRIS_PG' AND "status" = 'PAID'
  GROUP BY "house_id"
)
UPDATE "houses" h
SET
  "pg_balance" = LEAST(h."active_balance", COALESCE(hp.pg_paid, 0)),
  "cash_balance" = GREATEST(0, h."active_balance" - LEAST(h."active_balance", COALESCE(hp.pg_paid, 0)))
FROM (SELECT "id" FROM "houses") ids
LEFT JOIN house_pg hp ON hp."house_id" = ids."id"
WHERE h."id" = ids."id";

-- CreateTable
CREATE TABLE "payment_webhook_logs" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "order_id" TEXT,
    "pg_reference" TEXT,
    "event_status" TEXT,
    "signature_valid" BOOLEAN NOT NULL DEFAULT false,
    "http_status" INTEGER NOT NULL,
    "error_message" TEXT,
    "payload" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_webhook_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payout_requests" (
    "id" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "bank_name" TEXT NOT NULL,
    "account_number" TEXT NOT NULL,
    "account_holder" TEXT NOT NULL,
    "status" "PayoutStatus" NOT NULL DEFAULT 'REQUESTED',
    "proof_url" TEXT,
    "notes" TEXT,
    "failure_reason" TEXT,
    "requested_by" TEXT NOT NULL,
    "processed_at" TIMESTAMP(3),
    "settled_at" TIMESTAMP(3),
    "failed_at" TIMESTAMP(3),
    "ledger_entry_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payout_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payment_webhook_logs_order_id_idx" ON "payment_webhook_logs"("order_id");

-- CreateIndex
CREATE INDEX "payment_webhook_logs_created_at_idx" ON "payment_webhook_logs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "payout_requests_ledger_entry_id_key" ON "payout_requests"("ledger_entry_id");

-- CreateIndex
CREATE INDEX "payout_requests_status_idx" ON "payout_requests"("status");

-- CreateIndex
CREATE UNIQUE INDEX "topup_transactions_idempotency_key_key" ON "topup_transactions"("idempotency_key");

-- CreateIndex
CREATE INDEX "topup_transactions_status_channel_created_at_idx" ON "topup_transactions"("status", "channel", "created_at");

-- AddForeignKey
ALTER TABLE "payout_requests" ADD CONSTRAINT "payout_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payout_requests" ADD CONSTRAINT "payout_requests_ledger_entry_id_fkey" FOREIGN KEY ("ledger_entry_id") REFERENCES "kas_ledger"("id") ON DELETE SET NULL ON UPDATE CASCADE;
