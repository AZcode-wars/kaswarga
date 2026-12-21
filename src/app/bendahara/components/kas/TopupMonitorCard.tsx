'use client';

import { formatWibDateTime } from '@/lib/patrol-date';
import type { TopupAdminItem, TopupStatusFilter, VoidTarget } from '../../types';

interface TopupMonitorCardProps {
  allTopups: TopupAdminItem[];
  topupStatusFilter: TopupStatusFilter;
  syncingTopupId: string | null;
  onFilterChange: (status: TopupStatusFilter) => void;
  onSyncTopup: (id: string) => void;
  onVoidCashTopup: (target: VoidTarget) => void;
}

export default function TopupMonitorCard({
  allTopups,
  topupStatusFilter,
  syncingTopupId,
  onFilterChange,
  onSyncTopup,
  onVoidCashTopup,
}: TopupMonitorCardProps) {
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-950">
          Semua Transaksi Top-Up Warga ({allTopups.length})
        </h3>
        <select
          value={topupStatusFilter}
          onChange={(e) => onFilterChange(e.target.value as TopupStatusFilter)}
          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">Semua Status</option>
          <option value="PENDING">PENDING</option>
          <option value="PAID">PAID</option>
          <option value="EXPIRED">EXPIRED</option>
        </select>
      </div>
      {allTopups.length === 0 ? (
        <p className="text-xs text-slate-500">
          Belum ada transaksi top-up pada filter ini.
        </p>
      ) : (
        <>
          {/* Mobile Top-Up List */}
          <div className="divide-y divide-slate-100 md:hidden">
            {allTopups.slice(0, 25).map((t) => (
              <div key={t.id} className="space-y-1.5 py-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {t.houseNumber} — {t.ownerName}
                    </p>
                    <p className="text-slate-500">
                      {t.channel === 'QRIS_PG' ? 'QRIS' : 'Tunai'} •{' '}
                      <span
                        className={`font-semibold ${
                          t.voidedAt
                            ? 'text-red-700'
                            : t.status === 'PAID'
                              ? 'text-emerald-700'
                              : t.status === 'PENDING'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                        }`}
                      >
                        {t.voidedAt ? 'DIBATALKAN' : t.status}
                      </span>{' '}
                      • {formatWibDateTime(t.createdAt)} WIB
                    </p>
                    {t.voidReason && (
                      <p className="text-[11px] text-red-600">
                        Alasan: {t.voidReason}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 font-bold text-slate-900 tabular-nums">
                    Rp {t.amount.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {t.channel === 'QRIS_PG' && t.status === 'PENDING' && (
                    <button
                      type="button"
                      disabled={syncingTopupId === t.id}
                      onClick={() => onSyncTopup(t.id)}
                      className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {syncingTopupId === t.id ? 'Memeriksa...' : 'Cek Status'}
                    </button>
                  )}
                  {t.channel === 'CASH_BENDAHARA' &&
                    t.status === 'PAID' &&
                    !t.voidedAt && (
                      <button
                        type="button"
                        onClick={() =>
                          onVoidCashTopup({
                            kind: 'cash_topup',
                            id: t.id,
                            label: `Setoran tunai ${t.houseNumber} Rp ${t.amount.toLocaleString('id-ID')}`,
                          })
                        }
                        className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                      >
                        Batalkan Setoran
                      </button>
                    )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Top-Up Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2.5 pr-3">Waktu (WIB)</th>
                  <th className="px-3 py-2.5">Rumah / Pemilik</th>
                  <th className="px-3 py-2.5">Kanal</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Nominal</th>
                  <th className="py-2.5 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allTopups.slice(0, 25).map((t) => (
                  <tr key={t.id} className="align-top hover:bg-slate-50/80">
                    <td className="whitespace-nowrap py-2.5 pr-3 text-slate-500 tabular-nums">
                      {formatWibDateTime(t.createdAt)}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-slate-900">
                        {t.houseNumber} — {t.ownerName}
                      </p>
                      {t.voidReason && (
                        <p className="text-[11px] text-red-600">
                          Alasan: {t.voidReason}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                      {t.channel === 'QRIS_PG' ? 'QRIS' : 'Tunai'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span
                        className={`font-semibold ${
                          t.voidedAt
                            ? 'text-red-700'
                            : t.status === 'PAID'
                              ? 'text-emerald-700'
                              : t.status === 'PENDING'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                        }`}
                      >
                        {t.voidedAt ? 'DIBATALKAN' : t.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-bold text-slate-900 tabular-nums">
                      Rp {t.amount.toLocaleString('id-ID')}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pl-3 text-right">
                      {t.channel === 'QRIS_PG' && t.status === 'PENDING' && (
                        <button
                          type="button"
                          disabled={syncingTopupId === t.id}
                          onClick={() => onSyncTopup(t.id)}
                          className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {syncingTopupId === t.id
                            ? 'Memeriksa...'
                            : 'Cek Status'}
                        </button>
                      )}
                      {t.channel === 'CASH_BENDAHARA' &&
                        t.status === 'PAID' &&
                        !t.voidedAt && (
                          <button
                            type="button"
                            onClick={() =>
                              onVoidCashTopup({
                                kind: 'cash_topup',
                                id: t.id,
                                label: `Setoran tunai ${t.houseNumber} Rp ${t.amount.toLocaleString('id-ID')}`,
                              })
                            }
                            className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                          >
                            Batalkan Setoran
                          </button>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
