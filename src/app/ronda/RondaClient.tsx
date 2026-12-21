'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  CloudOff,
  Flashlight,
  Keyboard,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { unsubscribeCurrentDevicePush } from '@/components/PushNotificationCard';

const OFFLINE_QUEUE_KEY = 'kaswarga_patrol_offline_queue_v1';
const STATUS_CACHE_KEY = 'kaswarga_patrol_status_cache_v1';
const REQUEST_TIMEOUT_MS = 10_000;

interface QueuedScan {
  clientId: string;
  qrToken: string;
  notes?: string;
  scannedAtClient: string;
  patrolDate: string;
  status: 'pending' | 'failed';
  error?: string;
}

function readOfflineQueue(): QueuedScan[] {
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(queue: QueuedScan[]) {
  try {
    window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

interface ChecklistHouse {
  id: string;
  houseNumber: string;
  ownerName: string;
  activeBalance: number;
  dailyRate: number;
  scanned: boolean;
  patrolLog: {
    amountCollected: number;
    notes: string | null;
    scannedAt: string;
    patrolUserName: string;
  } | null;
}

interface PatrolStatusResponse {
  patrolDate: string;
  wibHour: number;
  patrolWindow: { startHour: number; endHour: number };
  withinWindow: boolean;
  testBypass?: boolean;
  checklist: ChecklistHouse[];
}

function playBeep(success: boolean) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = success ? 'sine' : 'sawtooth';
    osc.frequency.value = success ? 880 : 240;
    gain.gain.value = 0.2;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close();
    }, 180);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

function vibrateSuccess() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([120, 60, 120]);
    }
  } catch {
    // Ignore vibration errors on unsupported browsers
  }
}

type FilterKey = 'all' | 'pending' | 'done';

export default function RondaClient({
  userName,
  hasHouse,
}: {
  userName: string;
  hasHouse: boolean;
}) {
  const router = useRouter();
  const [statusData, setStatusData] = useState<PatrolStatusResponse | null>(null);
  const [notes, setNotes] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [scanning, setScanning] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueue, setOfflineQueue] = useState<QueuedScan[]>([]);
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [liveWibTime, setLiveWibTime] = useState('');
  const [scanModal, setScanModal] = useState<{
    kind: 'success' | 'already_scanned' | 'archived' | 'queued';
    title: string;
    detail: string;
    amountText?: string;
    isZeroBalance?: boolean;
    patrolLogId?: string;
    queuedClientId?: string;
  } | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScannedTokenRef = useRef<string>('');
  const scanModalOpenRef = useRef(false);
  const statusDataRef = useRef<PatrolStatusResponse | null>(null);
  const syncingRef = useRef(false);

  useEffect(() => {
    scanModalOpenRef.current = Boolean(scanModal);
  }, [scanModal]);

  useEffect(() => {
    statusDataRef.current = statusData;
  }, [statusData]);

  useEffect(() => {
    if (!errorToast) return;
    const t = setTimeout(() => setErrorToast(null), 4000);
    return () => clearTimeout(t);
  }, [errorToast]);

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
    [updateQueue]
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
              data.error || 'Menunggu jeda antar scan sebelum sinkronisasi berikutnya.'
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
  }, [loadStatus, updateQueue]);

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
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, [loadStatus, syncOfflineQueue]);

  async function submitScan(qrToken: string) {
    if (processing) return;
    setProcessing(true);
    setErrorToast(null);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      playBeep(true);
      enqueueOfflineScan(qrToken);
      setProcessing(false);
      setTimeout(() => {
        lastScannedTokenRef.current = '';
      }, 3000);
      return;
    }

    try {
      const res = await fetchWithTimeout('/api/patrol/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        playBeep(false);
        if (res.status === 409) {
          const isArchived =
            data.code === 'HOUSE_ARCHIVED' ||
            /diarsipkan/i.test(String(data.error ?? ''));
          if (isArchived) {
            setScanModal({
              kind: 'archived',
              title: 'Rumah Diarsipkan',
              detail: data.houseNumber
                ? `Rumah ${data.houseNumber}${data.ownerName ? ` — ${data.ownerName}` : ''} sedang berstatus arsip.`
                : data.error || 'Rumah ini sedang berstatus arsip.',
              amountText:
                'Saldo tidak dipotong & tidak masuk ke kas jimpitan',
            });
          } else {
            setScanModal({
              kind: 'already_scanned',
              title: 'Rumah Sudah Dipindai',
              detail:
                data.error ||
                'Rumah ini sudah dipindai pada siklus malam ini.',
            });
          }
        } else {
          setErrorToast(data.error || 'Scan ditolak.');
        }
      } else {
        playBeep(true);
        vibrateSuccess();
        setNotes('');
        setScanModal({
          kind: 'success',
          title: 'Scan Ronda Berhasil',
          detail: `Rumah ${data.houseNumber} — ${data.ownerName}`,
          amountText:
            data.amountCollected > 0
              ? `Dipotong Rp ${data.amountCollected.toLocaleString('id-ID')}`
              : 'Saldo rumah kosong',
          isZeroBalance: data.amountCollected === 0,
          patrolLogId: data.patrolLog?.id,
        });
        await loadStatus();
      }
    } catch {
      playBeep(false);
      enqueueOfflineScan(qrToken);
    } finally {
      setProcessing(false);
      setTimeout(() => {
        lastScannedTokenRef.current = '';
      }, 3000);
    }
  }

  async function handleCloseScanModal() {
    if (!scanModal) return;
    const trimmed = notes.trim();

    if (trimmed && scanModal.patrolLogId) {
      setSavingNote(true);
      try {
        const res = await fetchWithTimeout('/api/patrol/scan', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patrolLogId: scanModal.patrolLogId,
            notes: trimmed,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setErrorToast(data.error || 'Gagal menyimpan catatan.');
          return;
        }
        await loadStatus();
      } catch {
        setErrorToast('Sinyal lemah, gagal menyimpan catatan.');
        return;
      } finally {
        setSavingNote(false);
      }
    } else if (trimmed && scanModal.queuedClientId) {
      const updated = readOfflineQueue().map((item) =>
        item.clientId === scanModal.queuedClientId
          ? { ...item, notes: trimmed }
          : item
      );
      updateQueue(updated);
    }

    setNotes('');
    setScanModal(null);
  }

  async function toggleTorch() {
    try {
      const video = document.querySelector('#qr-reader video') as HTMLVideoElement | null;
      const stream = video?.srcObject as MediaStream | null;
      const track = stream?.getVideoTracks()?.[0];
      if (!track) return;
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
      setErrorToast('Lampu senter tidak didukung di perangkat/browser ini.');
    }
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = manualCode.trim();
    if (!cleaned) return;
    submitScan(cleaned);
    setManualCode('');
  }

  async function startCamera() {
    setErrorToast(null);
    try {
      const scanner = new Html5Qrcode('qr-reader');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          if (scanModalOpenRef.current) return;
          if (decodedText === lastScannedTokenRef.current) return;
          lastScannedTokenRef.current = decodedText;
          submitScan(decodedText);
        },
        () => {}
      );
      setScanning(true);
      setTorchOn(false);
      setTimeout(() => {
        try {
          const video = document.querySelector('#qr-reader video') as HTMLVideoElement | null;
          const stream = video?.srcObject as MediaStream | null;
          const track = stream?.getVideoTracks()?.[0];
          const caps = track?.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean };
          setTorchSupported(Boolean(caps?.torch));
        } catch {
          setTorchSupported(false);
        }
      }, 300);
    } catch {
      setErrorToast(
        'Kamera belakang tidak dapat diakses. Pastikan izin kamera diaktifkan.'
      );
    }
  }

  async function stopCamera() {
    if (scannerRef.current && scannerRef.current.isScanning) {
      await scannerRef.current.stop();
      scannerRef.current.clear();
    }
    setScanning(false);
    setTorchOn(false);
    setTorchSupported(false);
  }

  async function handleLogout() {
    await stopCamera();
    await unsubscribeCurrentDevicePush();
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const checklist = statusData?.checklist ?? [];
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
    <div className="mx-auto min-h-screen w-full max-w-md bg-slate-950 pb-16 text-slate-100">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-950/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 text-slate-950">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white">Mode Patroli</h1>
            <p className="text-xs text-slate-400">{userName}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {hasHouse && (
            <Link
              href="/warga"
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Warga</span>
            </Link>
          )}
          <button
            onClick={handleLogout}
            aria-label="Keluar dari akun"
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <main className="space-y-4 p-4">
        {/* Info Jam Ronda */}
        {!statusData ? (
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-48 bg-slate-800" />
              <Skeleton className="h-5 w-20 bg-slate-800" />
            </div>
            <Skeleton className="h-3 w-64 bg-slate-800" />
          </div>
        ) : (
          <div
            className={`rounded-xl border p-3.5 text-xs ${
              statusData.withinWindow
                ? 'border-emerald-700 bg-emerald-950/60 text-emerald-100'
                : 'border-amber-700 bg-amber-950/60 text-amber-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2 font-bold">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0" />
                <span>
                  Siklus {statusData.patrolDate} •{' '}
                  {String(statusData.patrolWindow.startHour).padStart(2, '0')}
                  :00 –{' '}
                  {String(statusData.patrolWindow.endHour).padStart(2, '0')}:00
                  WIB
                </span>
              </div>
              {liveWibTime && (
                <span className="shrink-0 rounded bg-black/30 px-2 py-0.5 font-mono text-[11px] tabular-nums">
                  {liveWibTime} WIB
                </span>
              )}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-[11px] opacity-90">
                {statusData.testBypass
                  ? 'Mode Uji Coba: aturan jadwal & jam ronda sedang diabaikan.'
                  : statusData.withinWindow
                    ? 'Jam operasional aktif — silakan pindai QR di pagar rumah.'
                    : 'Di luar jam operasional ronda (scan akan ditolak server).'}
              </p>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  isOnline
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'bg-amber-500 text-slate-950'
                }`}
              >
                {isOnline ? (
                  <>
                    <Wifi className="h-3 w-3" />
                    <span>Online</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3 w-3" />
                    <span>Offline</span>
                  </>
                )}
              </span>
            </div>
          </div>
        )}

        {/* Live Camera QR Scanner + Senter + Kode Manual */}
        <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900 p-3.5">
          <div className="relative overflow-hidden rounded-lg bg-black">
            <div id="qr-reader" className="min-h-[48px] w-full" />
            {scanning && processing && (
              <div
                aria-live="polite"
                className="pointer-events-none absolute inset-0 z-10"
              >
                {/* Garis laser hijau glow bergerak atas-bawah */}
                <div
                  className="absolute inset-x-8 h-0.5 rounded-full bg-emerald-400 shadow-[0_0_14px_3px_rgba(52,211,153,0.9)]"
                  style={{
                    animation: 'patrol-scan-line 1.4s ease-in-out infinite',
                  }}
                />
                {/* Zona aman bawah: tidak menghalangi viewfinder tengah */}
                <div className="absolute inset-x-0 bottom-2.5 flex justify-center px-3">
                  <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/60 bg-slate-950/85 px-3.5 py-1 text-xs font-bold text-emerald-300 shadow-lg backdrop-blur-xs">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                    <span>Tahan Kamera • Memproses QR...</span>
                  </div>
                </div>
              </div>
            )}
          </div>
          {!scanning ? (
            <button
              onClick={startCamera}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 py-3 text-base font-bold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              <Camera className="h-5 w-5" />
              <span>Buka Kamera Scan QR</span>
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={stopCamera}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 py-3 text-sm font-bold text-white transition-colors hover:bg-red-500"
              >
                <CameraOff className="h-5 w-5" />
                <span>Matikan Kamera</span>
              </button>
              {torchSupported && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  className={`inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-lg border px-3.5 text-xs font-bold ${
                    torchOn
                      ? 'border-amber-400 bg-amber-400 text-slate-950'
                      : 'border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700'
                  }`}
                >
                  <Flashlight className="h-4 w-4" />
                  <span>{torchOn ? 'Mati' : 'Senter'}</span>
                </button>
              )}
            </div>
          )}

          {offlineQueue.length > 0 && (
            <div className="space-y-2 rounded-lg border border-amber-600/70 bg-amber-950/50 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-amber-200">
                  <CloudOff className="h-4 w-4 shrink-0" />
                  <span>Antrean Offline ({offlineQueue.length})</span>
                </div>
                <button
                  type="button"
                  disabled={syncingQueue || !isOnline}
                  onClick={() => void syncOfflineQueue()}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${syncingQueue ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {syncingQueue
                      ? 'Menyinkronkan...'
                      : isOnline
                        ? 'Sinkronkan'
                        : 'Menunggu Sinyal'}
                  </span>
                </button>
              </div>
              <div className="space-y-1.5">
                {offlineQueue.map((item) => (
                  <div
                    key={item.clientId}
                    className="flex items-center justify-between gap-2 rounded-md border border-amber-800/60 bg-slate-950/60 px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[11px] text-slate-200">
                        {item.qrToken}
                      </p>
                      <p
                        className={`text-[10px] ${
                          item.status === 'failed'
                            ? 'text-red-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {item.status === 'failed'
                          ? item.error || 'Gagal sinkron'
                          : 'Menunggu sinkronisasi'}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Hapus dari antrean"
                      onClick={() =>
                        updateQueue(
                          offlineQueue.filter((x) => x.clientId !== item.clientId)
                        )
                      }
                      className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowManual((v) => !v)}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/60 py-2 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <Keyboard className="h-3.5 w-3.5" />
            <span>
              {showManual
                ? 'Tutup Input Kode Manual'
                : 'QR Rusak/Basah? Masukkan Kode Manual'}
            </span>
          </button>

          {showManual && (
            <form onSubmit={handleManualSubmit} className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Contoh: qr-house-a01"
                className="min-h-[42px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-white placeholder-slate-500"
              />
              <button
                type="submit"
                disabled={processing || !manualCode.trim()}
                className="min-h-[42px] rounded-lg bg-emerald-500 px-3.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                Kirim
              </button>
            </form>
          )}
        </div>

        {/* Progress & Checklist Rumah Malam Ini */}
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
            {!statusData ? (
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
      </main>

      {/* Modal Box: Scan Sukses / Sudah Di-scan */}
      {scanModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center shadow-xl">
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
                scanModal.kind === 'success'
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : scanModal.kind === 'queued'
                    ? 'bg-sky-500/20 text-sky-400'
                    : scanModal.kind === 'archived'
                      ? 'bg-red-500/20 text-red-400'
                      : 'bg-amber-500/20 text-amber-400'
              }`}
            >
              {scanModal.kind === 'success' ? (
                <CheckCircle2 className="h-10 w-10" />
              ) : scanModal.kind === 'queued' ? (
                <CloudOff className="h-10 w-10" />
              ) : scanModal.kind === 'archived' ? (
                <Archive className="h-10 w-10" />
              ) : (
                <AlertCircle className="h-10 w-10" />
              )}
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-white">
              {scanModal.title}
            </h3>
            <p className="mt-1.5 text-sm font-medium text-slate-200">
              {scanModal.detail}
            </p>
            {scanModal.amountText && (
              <p
                className={`mt-2 inline-block rounded-lg px-3 py-1 text-xs font-bold tabular-nums ${
                  scanModal.kind === 'archived'
                    ? 'border border-red-500/40 bg-red-500/20 text-red-200'
                    : scanModal.isZeroBalance
                      ? 'border border-amber-500/40 bg-amber-500/20 text-amber-300'
                      : 'bg-emerald-950 text-emerald-300'
                }`}
              >
                {scanModal.amountText}
              </p>
            )}
            {(scanModal.patrolLogId || scanModal.queuedClientId) && (
              <div className="mt-4 space-y-2 text-left">
                <label className="block text-xs font-semibold text-slate-300">
                  Catatan Patroli (opsional)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Pagar terkunci aman / lampu mati"
                  className="min-h-[42px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500"
                />
                <div className="flex flex-wrap gap-1.5">
                  {['Aman', 'Pagar terkunci', 'Lampu mati', 'Rumah kosong'].map(
                    (chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setNotes(chip)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          notes === chip
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                            : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-emerald-500 hover:text-emerald-300'
                        }`}
                      >
                        {chip}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
            <button
              type="button"
              disabled={savingNote}
              onClick={() => void handleCloseScanModal()}
              className={`mt-5 min-h-[48px] w-full rounded-xl py-3 text-sm font-bold transition-colors disabled:opacity-50 ${
                scanModal.kind === 'success'
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : scanModal.kind === 'queued'
                    ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                    : scanModal.kind === 'archived'
                      ? 'bg-red-500 text-white hover:bg-red-400'
                      : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              }`}
            >
              {savingNote
                ? 'Menyimpan Catatan...'
                : notes.trim() &&
                    (scanModal.patrolLogId || scanModal.queuedClientId)
                  ? 'Simpan Catatan & Lanjut'
                  : scanModal.kind === 'success' || scanModal.kind === 'queued'
                    ? 'Lanjut Scan Berikutnya'
                    : 'Tutup'}
            </button>
          </div>
        </div>
      )}

      {/* Toast Notification: Scan Gagal */}
      {errorToast && (
        <div
          role="alert"
          className="fixed bottom-5 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-red-600 bg-red-950 px-4 py-3 text-xs font-semibold text-red-100 shadow-lg"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{errorToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorToast(null)}
            className="shrink-0 rounded px-2 py-1 text-[11px] text-red-300 hover:bg-red-900"
          >
            Tutup
          </button>
        </div>
      )}
    </div>
  );
}
