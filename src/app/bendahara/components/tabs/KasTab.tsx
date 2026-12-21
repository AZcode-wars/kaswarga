'use client';

import KasTransparencyCard, {
  type KasEntryItem,
  type KasSummaryData,
} from '@/components/KasTransparencyCard';
import ReceiptDropzone, { type UploadStatus } from '@/components/ReceiptDropzone';
import CurrencyInput from '@/components/CurrencyInput';
import { Skeleton } from '@/components/ui/skeleton';
import TopupMonitorCard from '../kas/TopupMonitorCard';
import PayoutSection from '../kas/PayoutSection';
import type {
  PayoutItem,
  TopupAdminItem,
  TopupStatusFilter,
  VoidTarget,
} from '../../types';

interface KasTabProps {
  loadingKas: boolean;
  kasSummary: KasSummaryData | null;
  kasEntries: KasEntryItem[];
  kasPage: number;
  kasTotalPages: number;
  allTopups: TopupAdminItem[];
  topupStatusFilter: TopupStatusFilter;
  syncingTopupId: string | null;
  payouts: PayoutItem[];
  payoutAmount: string;
  setPayoutAmount: (v: string) => void;
  payoutBankName: string;
  setPayoutBankName: (v: string) => void;
  payoutAccountNumber: string;
  setPayoutAccountNumber: (v: string) => void;
  payoutAccountHolder: string;
  setPayoutAccountHolder: (v: string) => void;
  settlingPayoutId: string | null;
  setSettlingPayoutId: (id: string | null) => void;
  settleProofFile: File | null;
  setSettleProofFile: (file: File | null) => void;
  failingPayoutId: string | null;
  setFailingPayoutId: (id: string | null) => void;
  failReason: string;
  setFailReason: (v: string) => void;
  updatingPayout: boolean;
  expenseSource: 'CASH_HAND' | 'DIGITAL_PG';
  setExpenseSource: (v: 'CASH_HAND' | 'DIGITAL_PG') => void;
  expenseAmount: string;
  setExpenseAmount: (v: string) => void;
  expenseDesc: string;
  setExpenseDesc: (v: string) => void;
  expenseFile: File | null;
  setExpenseFile: (file: File | null) => void;
  expenseIsPublic: boolean;
  setExpenseIsPublic: (v: boolean) => void;
  expenseUploadStatus: UploadStatus;
  onLoadKasPage: (page: number) => void;
  onToggleLedgerPublic: (id: string, isPublic: boolean) => void;
  onOpenVoid: (target: VoidTarget) => void;
  onTopupFilterChange: (status: TopupStatusFilter) => void;
  onSyncTopup: (id: string) => void;
  onPayoutPg: (e: React.FormEvent) => void;
  onTransitionPayout: (
    id: string,
    status: 'PROCESSING' | 'SETTLED' | 'FAILED',
    opts?: { proof?: File | null; failureReason?: string }
  ) => void;
  onAddExpense: (e: React.FormEvent) => void;
}

export default function KasTab({
  loadingKas,
  kasSummary,
  kasEntries,
  kasPage,
  kasTotalPages,
  allTopups,
  topupStatusFilter,
  syncingTopupId,
  payouts,
  payoutAmount,
  setPayoutAmount,
  payoutBankName,
  setPayoutBankName,
  payoutAccountNumber,
  setPayoutAccountNumber,
  payoutAccountHolder,
  setPayoutAccountHolder,
  settlingPayoutId,
  setSettlingPayoutId,
  settleProofFile,
  setSettleProofFile,
  failingPayoutId,
  setFailingPayoutId,
  failReason,
  setFailReason,
  updatingPayout,
  expenseSource,
  setExpenseSource,
  expenseAmount,
  setExpenseAmount,
  expenseDesc,
  setExpenseDesc,
  expenseFile,
  setExpenseFile,
  expenseIsPublic,
  setExpenseIsPublic,
  expenseUploadStatus,
  onLoadKasPage,
  onToggleLedgerPublic,
  onOpenVoid,
  onTopupFilterChange,
  onSyncTopup,
  onPayoutPg,
  onTransitionPayout,
  onAddExpense,
}: KasTabProps) {
  return (
    <div className="space-y-4 md:grid md:grid-cols-12 md:items-start md:gap-6 md:space-y-0">
      <div className="md:col-span-7 lg:col-span-8">
        {loadingKas ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5"
                >
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-6 w-28" />
                  <Skeleton className="h-3 w-20" />
                </div>
              ))}
            </div>
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <Skeleton className="h-4 w-36" />
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="flex items-center justify-between border-t border-slate-100 pt-3"
                >
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-44" />
                    <Skeleton className="h-3 w-28" />
                  </div>
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          kasSummary && (
            <div className="space-y-3">
              <KasTransparencyCard
                summary={kasSummary}
                entries={kasEntries}
                onTogglePublic={onToggleLedgerPublic}
                onVoidExpense={(id, desc) =>
                  onOpenVoid({
                    kind: 'expense',
                    id,
                    label: desc,
                  })
                }
              />
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={kasPage <= 1}
                    onClick={() => onLoadKasPage(kasPage - 1)}
                    className="rounded-lg border border-slate-300 px-3 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Sebelumnya
                  </button>
                  <span className="text-slate-600 tabular-nums">
                    Hal. {kasPage} / {kasTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={kasPage >= kasTotalPages}
                    onClick={() => onLoadKasPage(kasPage + 1)}
                    className="rounded-lg border border-slate-300 px-3 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Berikutnya
                  </button>
                </div>
                <a
                  href="/api/kas/summary?format=csv"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
                >
                  Unduh CSV
                </a>
              </div>

              <TopupMonitorCard
                allTopups={allTopups}
                topupStatusFilter={topupStatusFilter}
                syncingTopupId={syncingTopupId}
                onFilterChange={onTopupFilterChange}
                onSyncTopup={onSyncTopup}
                onVoidCashTopup={onOpenVoid}
              />
            </div>
          )
        )}
      </div>

      <div className="space-y-4 md:col-span-5 lg:col-span-4">
        <PayoutSection
          kasSummary={kasSummary}
          payouts={payouts}
          payoutAmount={payoutAmount}
          setPayoutAmount={setPayoutAmount}
          payoutBankName={payoutBankName}
          setPayoutBankName={setPayoutBankName}
          payoutAccountNumber={payoutAccountNumber}
          setPayoutAccountNumber={setPayoutAccountNumber}
          payoutAccountHolder={payoutAccountHolder}
          setPayoutAccountHolder={setPayoutAccountHolder}
          settlingPayoutId={settlingPayoutId}
          setSettlingPayoutId={setSettlingPayoutId}
          settleProofFile={settleProofFile}
          setSettleProofFile={setSettleProofFile}
          failingPayoutId={failingPayoutId}
          setFailingPayoutId={setFailingPayoutId}
          failReason={failReason}
          setFailReason={setFailReason}
          updatingPayout={updatingPayout}
          onPayoutPg={onPayoutPg}
          onTransitionPayout={onTransitionPayout}
        />

        {/* Form Catat Pengeluaran Kas + Foto Nota */}
        <form
          onSubmit={onAddExpense}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
        >
          <h2 className="text-sm font-bold text-slate-950">
            Catat Pengeluaran Kas RT
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Sumber Dana
            </label>
            <select
              value={expenseSource}
              onChange={(e) =>
                setExpenseSource(e.target.value as 'CASH_HAND' | 'DIGITAL_PG')
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="CASH_HAND">
                Cash di Bendahara (Tersedia: Rp{' '}
                {(kasSummary?.availableKas.cashHand ?? 0).toLocaleString(
                  'id-ID'
                )}
                )
              </option>
              <option value="DIGITAL_PG">
                Digital PG (Tersedia: Rp{' '}
                {(
                  kasSummary?.availableKas.withdrawableDigitalPg ??
                  kasSummary?.availableKas.digitalPg ??
                  0
                ).toLocaleString('id-ID')}
                )
              </option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nominal Pengeluaran
            </label>
            <CurrencyInput
              placeholder="15.000"
              value={expenseAmount}
              onChange={setExpenseAmount}
              className="mt-1"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Keterangan Keperluan
            </label>
            <input
              type="text"
              placeholder="Contoh: Beli kopi & gorengan pos ronda"
              value={expenseDesc}
              onChange={(e) => setExpenseDesc(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <ReceiptDropzone
            file={expenseFile}
            status={expenseUploadStatus}
            onFileChange={setExpenseFile}
          />
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={expenseIsPublic}
              onChange={(e) => setExpenseIsPublic(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>
              Tampilkan pengeluaran ini di laporan warga (centang untuk
              pengeluaran besar)
            </span>
          </label>
          <button
            type="submit"
            disabled={
              expenseUploadStatus === 'uploading' ||
              !expenseAmount ||
              Number(expenseAmount) <= 0 ||
              !expenseDesc.trim()
            }
            className="min-h-[48px] w-full rounded-lg bg-slate-900 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {expenseUploadStatus === 'uploading'
              ? 'Mengunggah...'
              : 'Simpan Pengeluaran'}
          </button>
        </form>
      </div>
    </div>
  );
}
