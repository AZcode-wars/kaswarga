-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('WARGA', 'RONDA', 'BENDAHARA');

-- CreateEnum
CREATE TYPE "TopupChannel" AS ENUM ('QRIS_PG', 'CASH_BENDAHARA');

-- CreateEnum
CREATE TYPE "TopupStatus" AS ENUM ('PENDING', 'PAID', 'EXPIRED');

-- CreateEnum
CREATE TYPE "LedgerType" AS ENUM ('IN_JIMPITAN', 'OUT_EXPENSE', 'PAYOUT_PG');

-- CreateEnum
CREATE TYPE "SourceBucket" AS ENUM ('DIGITAL_PG', 'CASH_HAND');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "house_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "houses" (
    "id" TEXT NOT NULL,
    "house_number" TEXT NOT NULL,
    "owner_name" TEXT NOT NULL,
    "qr_token" TEXT NOT NULL,
    "active_balance" INTEGER NOT NULL DEFAULT 0,
    "daily_rate" INTEGER NOT NULL DEFAULT 1000,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "houses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topup_transactions" (
    "id" TEXT NOT NULL,
    "house_id" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "daily_rate_set" INTEGER NOT NULL,
    "channel" "TopupChannel" NOT NULL,
    "pg_reference" TEXT,
    "status" "TopupStatus" NOT NULL DEFAULT 'PENDING',
    "created_by" TEXT NOT NULL,
    "paid_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "topup_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patrol_logs" (
    "id" TEXT NOT NULL,
    "house_id" TEXT NOT NULL,
    "patrol_user_id" TEXT NOT NULL,
    "amount_collected" INTEGER NOT NULL,
    "patrol_date" DATE NOT NULL,
    "notes" TEXT,
    "scanned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patrol_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kas_ledger" (
    "id" TEXT NOT NULL,
    "type" "LedgerType" NOT NULL,
    "source_bucket" "SourceBucket" NOT NULL,
    "amount" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "receipt_url" TEXT,
    "recorded_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kas_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_settings" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "patrol_schedules" (
    "id" TEXT NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patrol_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "houses_house_number_key" ON "houses"("house_number");

-- CreateIndex
CREATE UNIQUE INDEX "houses_qr_token_key" ON "houses"("qr_token");

-- CreateIndex
CREATE UNIQUE INDEX "topup_transactions_pg_reference_key" ON "topup_transactions"("pg_reference");

-- CreateIndex
CREATE UNIQUE INDEX "patrol_logs_house_id_patrol_date_key" ON "patrol_logs"("house_id", "patrol_date");

-- CreateIndex
CREATE UNIQUE INDEX "patrol_schedules_day_of_week_user_id_key" ON "patrol_schedules"("day_of_week", "user_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_house_id_fkey" FOREIGN KEY ("house_id") REFERENCES "houses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topup_transactions" ADD CONSTRAINT "topup_transactions_house_id_fkey" FOREIGN KEY ("house_id") REFERENCES "houses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topup_transactions" ADD CONSTRAINT "topup_transactions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patrol_logs" ADD CONSTRAINT "patrol_logs_house_id_fkey" FOREIGN KEY ("house_id") REFERENCES "houses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patrol_logs" ADD CONSTRAINT "patrol_logs_patrol_user_id_fkey" FOREIGN KEY ("patrol_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kas_ledger" ADD CONSTRAINT "kas_ledger_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patrol_schedules" ADD CONSTRAINT "patrol_schedules_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
