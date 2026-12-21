'use client';

import type { KasSummaryData } from '@/components/KasTransparencyCard';
import CurrencyInput from '@/components/CurrencyInput';
import type { PayoutItem } from '../../types';

interface PayoutSectionProps {
  kasSummary: KasSummaryData | null;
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
  onPayoutPg: (e: React.FormEvent) => void;
  onTransitionPayout: (
    id: string,
    status: 'PROCESSING' | 'SETTLED' | 'FAILED',
    opts?: { proof?: File | null; failureReason?: string }
  ) => void;
}

export default function PayoutSection({
  kasSummary,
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
  onPayoutPg,
  onTransitionPayout,
}: PayoutSectionProps) {
  return (
    <>
      {/* Form Pengajuan Payout PG dengan Guardrail */}
      <form
        onSubmit={onPayoutPg}
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
      >
        <div>
          <h2 className="text-sm font-bold text-slate-950">
            Pengajuan Pencairan Dana PG
          </h2>
          <p className="text-xs text-slate-600">
            Maksimal ajukan Kas Sah di PG:{' '}
            <strong className="text-slate-950 tabular-nums">
              Rp{' '}
              {(
                kasSummary?.availableKas.withdrawableDigitalPg ??
                kasSummary?.availableKas.digitalPg ??
                0
              ).toLocaleString('id-ID')}
            </strong>
          </p>
          {((kasSummary?.totals?.pgFee ?? 0) > 0 ||
            (kasSummary?.totals?.pendingPayoutPg ?? 0) > 0) && (
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              MDR PG: Rp{' '}
              {(kasSummary?.totals?.pgFee ?? 0).toLocaleString('id-ID')} •
              Tertahan: Rp{' '}
              {(kasSummary?.totals?.pendingPayoutPg ?? 0).toLocaleString(
                'id-ID'
              )}
            </p>
          )}
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Nominal Payout
          </label>
          <CurrencyInput
            placeholder="5.000"
            value={payoutAmount}
            onChange={setPayoutAmount}
            className="mt-1"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nama Bank
            </label>
            <input
              type="text"
              placeholder="BRI / BCA / BSI"
              value={payoutBankName}
              onChange={(e) => setPayoutBankName(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              No. Rekening
            </label>
            <input
              type="text"
              inputMode="numeric"
              placeholder="1234567890"
              value={payoutAccountNumber}
              onChange={(e) =>
                setPayoutAccountNumber(e.target.value.replace(/\D/g, ''))
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
              required
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Atas Nama Rekening RT
          </label>
          <input
            type="text"
            value={payoutAccountHolder}
            onChange={(e) => setPayoutAccountHolder(e.target.value)}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            required
          />
        </div>
        <button
          type="submit"
          disabled={
            !payoutAmount ||
            Number(payoutAmount) <= 0 ||
            !payoutBankName.trim() ||
            payoutAccountNumber.length < 5 ||
            !payoutAccountHolder.trim()
          }
          className="min-h-[44px] w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Ajukan Pencairan PG
        </button>
      </form>

      {/* Daftar Status Payout PG */}
      {payouts.length > 0 && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-bold text-slate-950">
            Riwayat Pengajuan Payout ({payouts.length})
          </h3>
          <div className="divide-y divide-slate-100">
            {payouts.map((p) => {
              const isOpen =
                p.status === 'REQUESTED' || p.status === 'PROCESSING';
              return (
                <div key={p.id} className="space-y-2 py-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {p.bankName} {p.accountNumber}
                      </p>
                      <p className="text-slate-600">
                        a.n. {p.accountHolder} •{' '}
                        <span
                          className={`font-bold ${
                            p.status === 'SETTLED'
                              ? 'text-emerald-700'
                              : p.status === 'FAILED'
                                ? 'text-red-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {p.status}
                        </span>
                      </p>
                      {p.failureReason && (
                        <p className="text-red-600">Alasan: {p.failureReason}</p>
                      )}
                      {p.proofUrl && (
                        <a
                          href={p.proofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block font-semibold text-blue-700 underline"
                        >
                          Lihat Bukti Transfer
                        </a>
                      )}
                    </div>
                    <span className="shrink-0 font-bold text-slate-900 tabular-nums">
                      Rp {p.amount.toLocaleString('id-ID')}
                    </span>
                  </div>

                  {isOpen && (
                    <div className="flex flex-wrap gap-1.5">
                      {p.status === 'REQUESTED' && (
                        <button
                          type="button"
                          disabled={updatingPayout}
                          onClick={() => onTransitionPayout(p.id, 'PROCESSING')}
                          className="rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                        >
                          Proses
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={updatingPayout}
                        onClick={() => {
                          setSettlingPayoutId(
                            settlingPayoutId === p.id ? null : p.id
                          );
                          setFailingPayoutId(null);
                          setSettleProofFile(null);
                        }}
                        className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        Tandai Settled
                      </button>
                      <button
                        type="button"
                        disabled={updatingPayout}
                        onClick={() => {
                          setFailingPayoutId(
                            failingPayoutId === p.id ? null : p.id
                          );
                          setSettlingPayoutId(null);
                          setFailReason('');
                        }}
                        className="rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        Gagal
                      </button>
                    </div>
                  )}

                  {settlingPayoutId === p.id && (
                    <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
                      <label className="block text-[11px] font-semibold text-emerald-900">
                        Unggah Bukti Transfer (opsional, maks 5 MB)
                      </label>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) =>
                          setSettleProofFile(e.target.files?.[0] ?? null)
                        }
                        className="block w-full text-[11px] text-slate-700"
                      />
                      <button
                        type="button"
                        disabled={updatingPayout}
                        onClick={() =>
                          onTransitionPayout(p.id, 'SETTLED', {
                            proof: settleProofFile,
                          })
                        }
                        className="w-full rounded-lg bg-emerald-700 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        {updatingPayout
                          ? 'Menyimpan...'
                          : 'Konfirmasi Sudah Ditransfer'}
                      </button>
                    </div>
                  )}

                  {failingPayoutId === p.id && (
                    <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-2.5">
                      <input
                        type="text"
                        placeholder="Alasan pembatalan / gagal transfer"
                        value={failReason}
                        onChange={(e) => setFailReason(e.target.value)}
                        className="w-full rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-[11px]"
                      />
                      <button
                        type="button"
                        disabled={updatingPayout || !failReason.trim()}
                        onClick={() =>
                          onTransitionPayout(p.id, 'FAILED', {
                            failureReason: failReason.trim(),
                          })
                        }
                        className="w-full rounded-lg bg-red-700 py-1.5 text-[11px] font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                      >
                        Konfirmasi Payout Gagal
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
