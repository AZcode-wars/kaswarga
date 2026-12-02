'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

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
  const [processing, setProcessing] = useState(false);
  const [liveWibTime, setLiveWibTime] = useState('');
  const [scanModal, setScanModal] = useState<{
    kind: 'success' | 'already_scanned';
    title: string;
    detail: string;
    amountText?: string;
  } | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScannedTokenRef = useRef<string>('');
  const notesRef = useRef<string>('');

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  useEffect(() => {
    if (!errorToast) return;
    const t = setTimeout(() => setErrorToast(null), 4000);
    return () => clearTimeout(t);
  }, [errorToast]);

  async function loadStatus() {
    const res = await fetch('/api/patrol/status');
    if (res.ok) {
      const data = await res.json();
      setStatusData(data);
    }
  }

  useEffect(() => {
    loadStatus();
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
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  async function submitScan(qrToken: string) {
    if (processing) return;
    setProcessing(true);
    setErrorToast(null);

    try {
      const res = await fetch('/api/patrol/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          qrToken,
          notes: notesRef.current || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        playBeep(false);
        if (res.status === 409) {
          setScanModal({
            kind: 'already_scanned',
            title: 'Rumah Sudah Dipindai',
            detail:
              data.error || 'Rumah ini sudah dipindai pada siklus malam ini.',
          });
        } else {
          setErrorToast(data.error || 'Scan ditolak.');
        }
      } else {
        playBeep(true);
        vibrateSuccess();
        setScanModal({
          kind: 'success',
          title: 'Scan Ronda Berhasil',
          detail: `Rumah ${data.houseNumber} — ${data.ownerName}`,
          amountText:
            data.amountCollected > 0
              ? `Dipotong Rp ${data.amountCollected.toLocaleString('id-ID')}`
              : 'Tercatat hadir ronda (Saldo Rp 0)',
        });
        setNotes('');
        await loadStatus();
      }
    } catch {
      playBeep(false);
      setErrorToast('Gagal terhubung ke server.');
    } finally {
      setProcessing(false);
      setTimeout(() => {
        lastScannedTokenRef.current = '';
      }, 3000);
    }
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
          if (decodedText === lastScannedTokenRef.current) return;
          lastScannedTokenRef.current = decodedText;
          submitScan(decodedText);
        },
        () => {}
      );
      setScanning(true);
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
  }

  async function handleLogout() {
    await stopCamera();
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
            <p className="mt-1 text-[11px] opacity-90">
              {statusData.withinWindow
                ? 'Jam operasional aktif — silakan pindai QR di pagar rumah.'
                : 'Di luar jam operasional ronda (scan akan ditolak server).'}
            </p>
          </div>
        )}

        {/* Catatan Keamanan Opsional */}
        <div>
          <label className="block text-xs font-semibold text-slate-300">
            Catatan Keamanan (opsional, isi sebelum scan)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Pagar terkunci aman / lampu teras mati"
            className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-400"
          />
        </div>

        {/* Live Camera QR Scanner (Tanpa Upload Galeri) */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-3.5">
          <div
            id="qr-reader"
            className="min-h-[48px] w-full overflow-hidden rounded-lg bg-black"
          />
          {!scanning ? (
            <button
              onClick={startCamera}
              className="mt-2.5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 py-3 text-base font-bold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              <Camera className="h-5 w-5" />
              <span>Buka Kamera Scan QR</span>
            </button>
          ) : (
            <button
              onClick={stopCamera}
              className="mt-2.5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-red-600 py-3 text-base font-bold text-white transition-colors hover:bg-red-500"
            >
              <CameraOff className="h-5 w-5" />
              <span>Matikan Kamera</span>
            </button>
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
                    <p className="mt-0.5 text-xs text-emerald-300 tabular-nums">
                      Dipindai • Rp{' '}
                      {h.patrolLog.amountCollected.toLocaleString('id-ID')}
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
                  : 'bg-amber-500/20 text-amber-400'
              }`}
            >
              {scanModal.kind === 'success' ? (
                <CheckCircle2 className="h-10 w-10" />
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
              <p className="mt-2 inline-block rounded-lg bg-emerald-950 px-3 py-1 text-xs font-bold text-emerald-300 tabular-nums">
                {scanModal.amountText}
              </p>
            )}
            <button
              type="button"
              onClick={() => setScanModal(null)}
              className={`mt-5 min-h-[48px] w-full rounded-xl py-3 text-sm font-bold transition-colors ${
                scanModal.kind === 'success'
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              }`}
            >
              {scanModal.kind === 'success'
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
