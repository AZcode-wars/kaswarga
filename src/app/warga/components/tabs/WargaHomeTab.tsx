'use client';

import {
  ArrowDownLeft,
  ArrowUpRight,
  QrCode,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import type { KasSummaryData } from '@/components/KasTransparencyCard';
import TonightPatrolCard from '@/components/TonightPatrolCard';
import { Skeleton } from '@/components/ui/skeleton';
import { formatWibDateTime } from '@/lib/patrol-date';
import type { PatrolHistoryItem, TopupHistoryItem } from '../../types';

interface WargaHomeTabProps {
  house: {
    id: string;
    houseNumber: string;
    ownerName: string;
    activeBalance: number;
    dailyRate: number;
  };
  remainingNights: number;
  kasSummary: KasSummaryData | null;
  patrolHistory: PatrolHistoryItem[];
  topupHistory: TopupHistoryItem[];
  syncFeedback: string;
  syncingTopupId: string | null;
  onGoTopup: () => void;
  onResumeQris: (item: TopupHistoryItem) => void;
  onSyncTopupStatus: (topupId: string) => void;
}

export default function WargaHomeTab({
  house,
  remainingNights,
  kasSummary,
  patrolHistory,
  topupHistory,
  syncFeedback,
  syncingTopupId,
  onGoTopup,
  onResumeQris,
  onSyncTopupStatus,
}: WargaHomeTabProps) {
  return (
    <>
      {/* Hero Balance Card */}
      <section className="rounded-xl bg-slate-900 p-5 text-white shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-300">
            Rumah {house.houseNumber} — {house.ownerName}
          </span>
          <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            {remainingNights} malam tersisa
          </span>
        </div>
        <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
          Rp {house.activeBalance.toLocaleString('id-ID')}
        </p>
        <p className="mt-1 text-xs text-slate-300 tabular-nums">
          Tarif aktif: Rp {house.dailyRate.toLocaleString('id-ID')} / malam
        </p>

        <button
          type="button"
          onClick={onGoTopup}
          className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-slate-100"
        >
          <Wallet className="h-4 w-4" />
          <span>Isi Saldo via QRIS</span>
        </button>
      </section>

      {!kasSummary ? (
        <div className="rounded-xl bg-slate-900 p-4 text-white">
          <div className="flex items-center justify-between">
            <Skeleton className="h-3.5 w-44 bg-slate-700" />
            <Skeleton className="h-6 w-20 rounded-full bg-slate-700" />
          </div>
          <Skeleton className="mt-3 h-7 w-32 bg-slate-700" />
          <Skeleton className="mt-2 h-3 w-52 bg-slate-800" />
        </div>
      ) : (
        kasSummary.tonightPatrol && (
          <TonightPatrolCard data={kasSummary.tonightPatrol} />
        )
      )}

      {/* Riwayat Scan Ronda */}
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-bold text-slate-950">
          Riwayat Ronda Rumah ({patrolHistory.length})
        </h2>
        {patrolHistory.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada riwayat patroli.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {patrolHistory.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between py-2.5 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <div>
                    <p className="font-semibold text-slate-900">
                      {log.patrolDate.slice(0, 10)} • {log.patrolUserName}
                    </p>
                    <p className="text-slate-500">
                      {formatWibDateTime(log.scannedAt)} WIB
                      {log.notes ? ` • "${log.notes}"` : ''}
                    </p>
                  </div>
                </div>
                <span className="font-bold text-slate-900 tabular-nums">
                  -Rp {log.amountCollected.toLocaleString('id-ID')}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Riwayat Top-Up */}
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-bold text-slate-950">
          Riwayat Top-Up ({topupHistory.length})
        </h2>
        {syncFeedback && (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            {syncFeedback}
          </p>
        )}
        {topupHistory.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada riwayat top-up.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {topupHistory.map((t) => {
              const isPendingQris =
                t.channel === 'QRIS_PG' && t.status === 'PENDING';
              const canResume =
                isPendingQris && Boolean(t.qrString || t.qrUrl);
              return (
                <div key={t.id} className="space-y-2 py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <ArrowDownLeft
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          t.status === 'PAID'
                            ? 'text-emerald-600'
                            : t.status === 'PENDING'
                              ? 'text-amber-600'
                              : 'text-slate-400'
                        }`}
                      />
                      <div>
                        <p className="font-semibold text-slate-900">
                          {t.channel === 'QRIS_PG'
                            ? 'QRIS Otomatis'
                            : 'Tunai Bendahara'}
                        </p>
                        <p className="text-slate-500">
                          {formatWibDateTime(t.createdAt)} WIB •{' '}
                          <span
                            className={`font-semibold ${
                              t.status === 'PAID'
                                ? 'text-emerald-700'
                                : t.status === 'PENDING'
                                  ? 'text-amber-700'
                                  : 'text-slate-500'
                            }`}
                          >
                            {t.status}
                          </span>
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-bold tabular-nums ${
                        t.status === 'PAID'
                          ? 'text-emerald-700'
                          : 'text-slate-600'
                      }`}
                    >
                      +Rp {t.amount.toLocaleString('id-ID')}
                    </span>
                  </div>
                  {isPendingQris && (
                    <div className="flex flex-wrap gap-2 pl-6">
                      {canResume && (
                        <button
                          type="button"
                          onClick={() => onResumeQris(t)}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          <span>Lanjutkan Bayar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={syncingTopupId === t.id}
                        onClick={() => onSyncTopupStatus(t.id)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            syncingTopupId === t.id ? 'animate-spin' : ''
                          }`}
                        />
                        <span>
                          {syncingTopupId === t.id
                            ? 'Memeriksa...'
                            : 'Cek Status'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
