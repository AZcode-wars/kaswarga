'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';
import {
  readOfflineQueue,
  syncPendingPatrolQueue,
} from '@/app/ronda/lib/patrol-offline';
import type { QueuedScan } from '@/app/ronda/types';

export default function OfflineSyncBanner() {
  const [queue, setQueue] = useState<QueuedScan[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const syncingRef = useRef(false);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runSyncRef = useRef<() => Promise<void>>(async () => {});

  const runSync = useCallback(async () => {
    if (syncingRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const current = readOfflineQueue();
    if (!current.some((item) => item.status === 'pending')) return;

    if (retryRef.current) {
      clearTimeout(retryRef.current);
      retryRef.current = null;
    }

    syncingRef.current = true;
    setSyncing(true);
    try {
      const outcome = await syncPendingPatrolQueue();
      setQueue(outcome.remaining);
      if (outcome.syncedCount > 0) {
        setNotice(`${outcome.syncedCount} scan ronda berhasil disinkronkan.`);
      } else if (outcome.archivedNotices.length > 0) {
        setNotice(outcome.archivedNotices[0]);
      } else if (outcome.rateLimitedMsg) {
        setNotice(outcome.rateLimitedMsg);
      }

      if (outcome.rateLimitedWaitSec !== null) {
        retryRef.current = setTimeout(() => {
          retryRef.current = null;
          void runSyncRef.current();
        }, (outcome.rateLimitedWaitSec + 1) * 1000);
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    runSyncRef.current = runSync;
  }, [runSync]);

  useEffect(() => {
    void Promise.resolve().then(() => {
      const items = readOfflineQueue();
      setQueue(items);
      if (
        items.some((i) => i.status === 'pending') &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        void runSync();
      }
    });

    const onOnline = () => void runSync();
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('online', onOnline);
      if (retryRef.current) clearTimeout(retryRef.current);
    };
  }, [runSync]);

  const pendingCount = queue.filter((q) => q.status === 'pending').length;
  const failedCount = queue.filter((q) => q.status === 'failed').length;

  if (pendingCount === 0 && failedCount === 0 && !notice) {
    return null;
  }

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold">
          <CloudOff className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            {pendingCount > 0
              ? `${pendingCount} scan ronda offline menunggu sinkronisasi`
              : failedCount > 0
                ? `${failedCount} scan offline gagal disinkronkan`
                : notice}
          </span>
        </div>
        {pendingCount > 0 && (
          <button
            type="button"
            disabled={syncing}
            onClick={() => void runSync()}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Mengirim...' : 'Kirim Sekarang'}</span>
          </button>
        )}
      </div>
      {notice && (pendingCount > 0 || failedCount > 0) && (
        <p className="mt-1.5 text-xs text-amber-800">{notice}</p>
      )}
    </div>
  );
}
