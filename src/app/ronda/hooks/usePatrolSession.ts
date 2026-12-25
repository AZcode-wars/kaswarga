'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getPatrolDateISOWIB } from '@/lib/patrol-date';
import {
  STATUS_CACHE_KEY,
  fetchWithTimeout,
  hashQrToken,
  playBeep,
  readOfflineQueue,
  syncPendingPatrolQueue,
  vibrateSuccess,
  writeCachedPatrolSession,
  writeOfflineQueue,
} from '../lib/patrol-offline';
import type { PatrolStatusResponse, QueuedScan, ScanModalState } from '../types';

interface UsePatrolSessionDeps {
  userName: string;
  hasHouse: boolean;
  scheduledDays?: number[];
  offlineMode?: boolean;
  setScanModal: (modal: ScanModalState | null) => void;
  setNotes: (notes: string) => void;
  setErrorToast: (msg: string | null) => void;
}

export function usePatrolSession({
  userName,
  hasHouse,
  scheduledDays,
  offlineMode = false,
  setScanModal,
  setNotes,
  setErrorToast,
}: UsePatrolSessionDeps) {
  const [statusData, setStatusData] = useState<PatrolStatusResponse | null>(
    null
  );
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueue, setOfflineQueue] = useState<QueuedScan[]>([]);
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [liveWibTime, setLiveWibTime] = useState('');

  const statusDataRef = useRef<PatrolStatusResponse | null>(null);
  const syncingRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    statusDataRef.current = statusData;
  }, [statusData]);

  useEffect(() => {
    if (!offlineMode && Array.isArray(scheduledDays)) {
      writeCachedPatrolSession({
        userName,
        hasHouse,
        scheduledDays,
        cachedAt: new Date().toISOString(),
      });
    }
  }, [hasHouse, offlineMode, scheduledDays, userName]);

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
        return;
      }
    } catch {
      // Fallback to cached status if offline/timeout
    } finally {
      setStatusLoaded(true);
    }

    try {
      const cached = window.localStorage.getItem(STATUS_CACHE_KEY);
      if (cached && !statusDataRef.current) {
        setStatusData(JSON.parse(cached) as PatrolStatusResponse);
      }
    } catch {
      // Ignore parse errors
    }
  }, []);

  const updateQueue = useCallback((next: QueuedScan[]) => {
    setOfflineQueue(next);
    writeOfflineQueue(next);
  }, []);

  const enqueueOfflineScan = useCallback(
    async (qrToken: string, noteValue?: string) => {
      const current = readOfflineQueue();
      const patrolDate =
        statusDataRef.current?.patrolDate ?? getPatrolDateISOWIB();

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

      const qrTokenHash = await hashQrToken(qrToken);
      const item: QueuedScan = {
        clientId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        qrToken,
        qrTokenHash,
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
    if (!current.some((i) => i.status === 'pending')) return;

    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }

    syncingRef.current = true;
    setSyncingQueue(true);

    try {
      const outcome = await syncPendingPatrolQueue();
      setOfflineQueue(outcome.remaining);

      if (outcome.archivedNotices.length > 0) {
        setErrorToast(outcome.archivedNotices[0]);
      } else if (outcome.rateLimitedMsg) {
        setErrorToast(outcome.rateLimitedMsg);
      }

      if (outcome.syncedCount > 0) {
        playBeep(true);
        vibrateSuccess();
        await loadStatus();
      }

      if (outcome.rateLimitedWaitSec !== null) {
        const waitMs = (outcome.rateLimitedWaitSec + 1) * 1000;
        retryTimerRef.current = setTimeout(() => {
          retryTimerRef.current = null;
          void syncOfflineQueue();
        }, waitMs);
      }
    } finally {
      syncingRef.current = false;
      setSyncingQueue(false);
    }
  }, [loadStatus, setErrorToast]);

  useEffect(() => {
    void Promise.resolve().then(() => {
      const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
      setIsOnline(online);
      setOfflineQueue(readOfflineQueue());

      if (offlineMode && !online) {
        try {
          const cached = window.localStorage.getItem(STATUS_CACHE_KEY);
          if (cached) {
            setStatusData(JSON.parse(cached) as PatrolStatusResponse);
          }
        } catch {
          // Ignore parse errors
        }
        setStatusLoaded(true);
        return;
      }

      void loadStatus().then(() => {
        if (online) {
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
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', refreshIfVisible);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [loadStatus, offlineMode, syncOfflineQueue]);

  return {
    statusData,
    statusLoaded,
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
