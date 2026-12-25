'use client';

import { Skeleton } from '@/components/ui/skeleton';
import type { ChecklistHouse, FilterKey, QueuedScan } from '../types';

interface PatrolChecklistProps {
  loaded: boolean;
  checklist: ChecklistHouse[];
  offlineQueue?: QueuedScan[];
  filter: FilterKey;
  setFilter: (f: FilterKey) => void;
}

export default function PatrolChecklist({
  loaded,
  checklist,
  offlineQueue = [],
  filter,
  setFilter,
}: PatrolChecklistProps) {
  const queuedHashes = new Set(
    offlineQueue
      .filter((q) => q.status === 'pending' && q.qrTokenHash)
      .map((q) => q.qrTokenHash as string)
  );

  const isHouseQueued = (h: ChecklistHouse) =>
    !h.scanned && Boolean(h.qrTokenHash && queuedHashes.has(h.qrTokenHash));

  const scannedCount = checklist.filter((h) => h.scanned).length;
  const queuedCount = checklist.filter((h) => isHouseQueued(h)).length;
  const doneOrQueuedCount = scannedCount + queuedCount;
  const totalCount = checklist.length;
  const progressPct =
    totalCount > 0 ? Math.round((doneOrQueuedCount / totalCount) * 100) : 0;

  const filteredChecklist = checklist.filter((h) => {
    const queued = isHouseQueued(h);
    if (filter === 'pending') return !h.scanned && !queued;
    if (filter === 'done') return h.scanned || queued;
    return true;
  });

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-100 tabular-nums">
          Checklist Rumah ({doneOrQueuedCount}/{totalCount})
        </h2>
        <span className="text-xs font-medium text-emerald-400 tabular-nums">
          {progressPct}%
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full bg-emerald-500 transition-[width] duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-3 gap-2 text-xs font-medium">
        {(
          [
            ['all', `Semua (${totalCount})`],
            ['pending', `Belum (${totalCount - doneOrQueuedCount})`],
            ['done', `Sudah (${doneOrQueuedCount})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`min-h-11 rounded-lg border px-2 py-2 tabular-nums transition-colors ${
              filter === key
                ? 'border-emerald-500/60 bg-slate-900 text-emerald-300'
                : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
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
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 p-4"
            >
              <div className="space-y-2">
                <Skeleton className="h-4 w-40 bg-slate-800" />
                <Skeleton className="h-3 w-32 bg-slate-800" />
              </div>
              <Skeleton className="h-6 w-16 rounded-md bg-slate-800" />
            </div>
          ))
        ) : checklist.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs text-slate-400">
            Daftar rumah belum tersedia di cache perangkat. Scan QR rumah tetap masuk ke antrean offline.
          </div>
        ) : (
          filteredChecklist.map((h) => {
            const queued = isHouseQueued(h);
            return (
              <div
                key={h.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-100">
                    {h.houseNumber} — {h.ownerName}
                  </p>
                  {h.scanned && h.patrolLog ? (
                    <p
                      className={`mt-1 text-xs tabular-nums ${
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
                  ) : queued ? (
                    <p className="mt-1 text-xs text-amber-300">
                      Tersimpan di antrean offline • Menunggu sinyal
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-slate-400">
                      Belum dipindai malam ini
                    </p>
                  )}
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${
                    h.scanned
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : queued
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                        : 'border-slate-700 bg-slate-950 text-slate-400'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      h.scanned
                        ? 'bg-emerald-400'
                        : queued
                          ? 'bg-amber-400'
                          : 'bg-slate-500'
                    }`}
                  />
                  <span>
                    {h.scanned ? 'Sudah' : queued ? 'Antrean' : 'Belum'}
                  </span>
                </span>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
