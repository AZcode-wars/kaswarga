-- AlterEnum: remove RONDA from UserRole (convert existing RONDA users to WARGA first)
CREATE TYPE "UserRole_new" AS ENUM ('WARGA', 'BENDAHARA');
UPDATE "users" SET "role" = 'WARGA' WHERE "role"::text = 'RONDA';
ALTER TABLE "users" ALTER COLUMN "role" TYPE "UserRole_new" USING ("role"::text::"UserRole_new");
ALTER TYPE "UserRole" RENAME TO "UserRole_old";
ALTER TYPE "UserRole_new" RENAME TO "UserRole";
DROP TYPE "UserRole_old";

-- AlterTable: users
ALTER TABLE "users"
  ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "token_version" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "must_change_pin" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: houses
ALTER TABLE "houses"
  ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable: topup_transactions
ALTER TABLE "topup_transactions"
  ADD COLUMN "voided_at" TIMESTAMP(3),
  ADD COLUMN "void_reason" TEXT;

-- AlterTable: kas_ledger
ALTER TABLE "kas_ledger"
  ADD COLUMN "is_public" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "voided_at" TIMESTAMP(3),
  ADD COLUMN "void_reason" TEXT,
  ADD COLUMN "reversal_of_id" TEXT;

CREATE UNIQUE INDEX "kas_ledger_reversal_of_id_key" ON "kas_ledger"("reversal_of_id");
CREATE INDEX "kas_ledger_created_at_idx" ON "kas_ledger"("created_at");

-- CreateTable: audit_logs
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actor_id" TEXT,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "details" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey"
  FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable: login_attempts
CREATE TABLE "login_attempts" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "failed_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "login_attempts_key_key" ON "login_attempts"("key");
