'use client';

import { Skeleton } from '@/components/ui/skeleton';
import type { ChecklistHouse, FilterKey } from '../types';

interface PatrolChecklistProps {
  loaded: boolean;
  checklist: ChecklistHouse[];
  filter: FilterKey;
  setFilter: (f: FilterKey) => void;
}

export default function PatrolChecklist({
  loaded,
  checklist,
  filter,
  setFilter,
}: PatrolChecklistProps) {
  const scannedCount = checklist.filter((h) => h.scanned).length;
  const totalCount = checklist.length;
  const progressPct =
    totalCount > 0 ? Math.round((scannedCount / totalCount) * 100) : 0;

  const filteredChecklist = checklist.filter((h) => {
    if (filter === 'pending') return !h.scanned;
    if (filter === 'done') return h.scanned;
    return true;
  });

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-white">
          Checklist Rumah ({scannedCount}/{totalCount})
        </h2>
        <span className="text-xs font-semibold text-emerald-400 tabular-nums">
          {progressPct}%
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full bg-emerald-500 transition-all"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-3 gap-1.5 text-xs font-semibold">
        {(
          [
            ['all', `Semua (${totalCount})`],
            ['pending', `Belum (${totalCount - scannedCount})`],
            ['done', `Sudah (${scannedCount})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`min-h-[38px] rounded-lg border px-2 py-1.5 transition-colors ${
              filter === key
                ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {!loaded ? (
          [0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 p-3.5"
            >
              <div className="space-y-2">
                <Skeleton className="h-4 w-40 bg-slate-800" />
                <Skeleton className="h-3 w-32 bg-slate-800" />
              </div>
              <Skeleton className="h-6 w-16 rounded-md bg-slate-800" />
            </div>
          ))
        ) : (
          filteredChecklist.map((h) => (
            <div
              key={h.id}
              className={`flex items-center justify-between rounded-xl border p-3.5 text-sm ${
                h.scanned
                  ? 'border-emerald-800 bg-emerald-950/40'
                  : 'border-slate-800 bg-slate-900'
              }`}
            >
              <div>
                <p className="font-bold text-white">
                  {h.houseNumber} — {h.ownerName}
                </p>
                {h.scanned && h.patrolLog ? (
                  <p
                    className={`mt-0.5 text-xs tabular-nums ${
                      h.patrolLog.amountCollected > 0
                        ? 'text-emerald-300'
                        : 'text-amber-300'
                    }`}
                  >
                    Dipindai •{' '}
                    {h.patrolLog.amountCollected > 0
                      ? `Rp ${h.patrolLog.amountCollected.toLocaleString('id-ID')}`
                      : 'Saldo rumah kosong'}
                    {h.patrolLog.notes ? ` • "${h.patrolLog.notes}"` : ''}
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-slate-400">
                    Belum dipindai malam ini
                  </p>
                )}
              </div>
              <span
                className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                  h.scanned
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {h.scanned ? 'SUDAH' : 'BELUM'}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
