'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  STATUS_CACHE_KEY,
  fetchWithTimeout,
  playBeep,
  readOfflineQueue,
  vibrateSuccess,
  writeOfflineQueue,
} from '../lib/patrol-offline';
import type { PatrolStatusResponse, QueuedScan, ScanModalState } from '../types';

interface UsePatrolSessionDeps {
  setScanModal: (modal: ScanModalState | null) => void;
  setNotes: (notes: string) => void;
  setErrorToast: (msg: string | null) => void;
}

export function usePatrolSession({
  setScanModal,
  setNotes,
  setErrorToast,
}: UsePatrolSessionDeps) {
  const [statusData, setStatusData] = useState<PatrolStatusResponse | null>(
    null
  );
  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueue, setOfflineQueue] = useState<QueuedScan[]>([]);
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [liveWibTime, setLiveWibTime] = useState('');

  const statusDataRef = useRef<PatrolStatusResponse | null>(null);
  const syncingRef = useRef(false);

  useEffect(() => {
    statusDataRef.current = statusData;
  }, [statusData]);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetchWithTimeout('/api/patrol/status');
      if (res.ok) {
        const data: PatrolStatusResponse = await res.json();
        setStatusData(data);
        try {
          window.localStorage.setItem(STATUS_CACHE_KEY, JSON.stringify(data));
        } catch {
          // Ignore storage errors
        }
      }
    } catch {
      // Fallback to cached status if offline/timeout
      try {
        const cached = window.localStorage.getItem(STATUS_CACHE_KEY);
        if (cached && !statusDataRef.current) {
          setStatusData(JSON.parse(cached) as PatrolStatusResponse);
        }
      } catch {
        // Ignore parse errors
      }
    }
  }, []);

  const updateQueue = useCallback((next: QueuedScan[]) => {
    setOfflineQueue(next);
    writeOfflineQueue(next);
  }, []);

  const enqueueOfflineScan = useCallback(
    (qrToken: string, noteValue?: string) => {
      const current = readOfflineQueue();
      const patrolDate =
        statusDataRef.current?.patrolDate ??
        new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

      const exists = current.some(
        (item) => item.qrToken === qrToken && item.patrolDate === patrolDate
      );
      if (exists) {
        setScanModal({
          kind: 'queued',
          title: 'Sudah Ada di Antrean Offline',
          detail: `Kode ${qrToken.slice(0, 20)} sudah disimpan dan akan disinkronkan saat sinyal kembali.`,
        });
        return;
      }

      const item: QueuedScan = {
        clientId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        qrToken,
        notes: noteValue || undefined,
        scannedAtClient: new Date().toISOString(),
        patrolDate,
        status: 'pending',
      };
      updateQueue([...current, item]);
      setNotes('');
      setScanModal({
        kind: 'queued',
        title: 'Disimpan ke Antrean Offline',
        detail: `Sinyal terputus/lemah. Kode ${qrToken.slice(0, 20)} akan dikirim otomatis saat koneksi kembali.`,
        queuedClientId: item.clientId,
      });
    },
    [setNotes, setScanModal, updateQueue]
  );

  const syncOfflineQueue = useCallback(async () => {
    if (syncingRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const current = readOfflineQueue();
    const pendingItems = current.filter((i) => i.status === 'pending');
    if (pendingItems.length === 0) return;

    syncingRef.current = true;
    setSyncingQueue(true);
    let remaining = [...current];
    let syncedCount = 0;

    try {
      for (const item of pendingItems) {
        try {
          const res = await fetchWithTimeout('/api/patrol/scan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              qrToken: item.qrToken,
              notes: item.notes,
              scannedAtClient: item.scannedAtClient,
            }),
          });

          if (res.ok || res.status === 409) {
            remaining = remaining.filter((x) => x.clientId !== item.clientId);
            if (res.ok) syncedCount += 1;
          } else if (res.status === 429) {
            // Keep pending to retry after cooldown
            const data = await res.json().catch(() => ({}));
            setErrorToast(
              data.error ||
                'Menunggu jeda antar scan sebelum sinkronisasi berikutnya.'
            );
            break;
          } else {
            const data = await res.json().catch(() => ({}));
            remaining = remaining.map((x) =>
              x.clientId === item.clientId
                ? {
                    ...x,
                    status: 'failed' as const,
                    error: data.error || `Gagal sinkron (HTTP ${res.status}).`,
                  }
                : x
            );
          }
        } catch {
          // Network dropped again while syncing; stop and keep remaining pending
          break;
        }
      }

      updateQueue(remaining);
      if (syncedCount > 0) {
        playBeep(true);
        vibrateSuccess();
        await loadStatus();
      }
    } finally {
      syncingRef.current = false;
      setSyncingQueue(false);
    }
  }, [loadStatus, setErrorToast, updateQueue]);

  useEffect(() => {
    void Promise.resolve().then(() => {
      setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
      setOfflineQueue(readOfflineQueue());
      loadStatus().then(() => {
        if (typeof navigator !== 'undefined' && navigator.onLine) {
          void syncOfflineQueue();
        }
      });
    });

    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const handleOnline = () => {
      setIsOnline(true);
      void loadStatus();
      void syncOfflineQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const refreshIfVisible = () => {
      if (
        document.visibilityState === 'visible' &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        void loadStatus();
      }
    };
    window.addEventListener('focus', refreshIfVisible);
    document.addEventListener('visibilitychange', refreshIfVisible);
    const statusTimer = setInterval(refreshIfVisible, 20_000);

    const updateClock = () => {
      const formatted = new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date());
      setLiveWibTime(formatted.replaceAll('.', ':'));
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => {
      clearInterval(timer);
      clearInterval(statusTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', refreshIfVisible);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [loadStatus, syncOfflineQueue]);

  return {
    statusData,
    isOnline,
    offlineQueue,
    syncingQueue,
    liveWibTime,
    loadStatus,
    updateQueue,
    enqueueOfflineScan,
    syncOfflineQueue,
  };
}
