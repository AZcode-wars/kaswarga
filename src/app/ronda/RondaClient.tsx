'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Html5Qrcode } from 'html5-qrcode';
import { AlertCircle, ArrowLeft, LogOut, ShieldCheck } from 'lucide-react';
import { unsubscribeCurrentDevicePush } from '@/components/PushNotificationCard';
import {
  clearCachedPatrolSession,
  fetchWithTimeout,
  playBeep,
  readOfflineQueue,
  vibrateSuccess,
} from './lib/patrol-offline';
import { usePatrolSession } from './hooks/usePatrolSession';
import PatrolStatusBanner from './components/PatrolStatusBanner';
import QrScannerPanel from './components/QrScannerPanel';
import PatrolChecklist from './components/PatrolChecklist';
import ScanResultModal from './components/ScanResultModal';
import type { FilterKey, ScanModalState } from './types';

export default function RondaClient({
  userName,
  hasHouse,
  scheduledDays,
  offlineMode = false,
  onExitOfflineMode,
}: {
  userName: string;
  hasHouse: boolean;
  scheduledDays?: number[];
  offlineMode?: boolean;
  onExitOfflineMode?: () => void;
}) {
  const router = useRouter();
  const [notes, setNotes] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [scanning, setScanning] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [scanModal, setScanModal] = useState<ScanModalState | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScannedTokenRef = useRef<string>('');
  const scanModalOpenRef = useRef(false);

  const {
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
  } = usePatrolSession({
    userName,
    hasHouse,
    scheduledDays,
    offlineMode,
    setScanModal,
    setNotes,
    setErrorToast,
  });

  useEffect(() => {
    scanModalOpenRef.current = Boolean(scanModal);
  }, [scanModal]);

  useEffect(() => {
    if (!errorToast) return;
    const t = setTimeout(() => setErrorToast(null), 4000);
    return () => clearTimeout(t);
  }, [errorToast]);

  useEffect(() => {
    return () => {
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  async function submitScan(qrToken: string) {
    if (processing) return;
    setProcessing(true);
    setErrorToast(null);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      playBeep(true);
      vibrateSuccess();
      await enqueueOfflineScan(qrToken);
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
      playBeep(true);
      vibrateSuccess();
      await enqueueOfflineScan(qrToken);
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
      const video = document.querySelector(
        '#qr-reader video'
      ) as HTMLVideoElement | null;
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
    void submitScan(cleaned);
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
          void submitScan(decodedText);
        },
        () => {}
      );
      setScanning(true);
      setTorchOn(false);
      setTimeout(() => {
        try {
          const video = document.querySelector(
            '#qr-reader video'
          ) as HTMLVideoElement | null;
          const stream = video?.srcObject as MediaStream | null;
          const track = stream?.getVideoTracks()?.[0];
          const caps = track?.getCapabilities?.() as MediaTrackCapabilities & {
            torch?: boolean;
          };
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
    clearCachedPatrolSession();
    await unsubscribeCurrentDevicePush();
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-md bg-slate-950 pb-16 text-slate-100">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800/80 bg-slate-950 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-slate-900 text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-slate-100">
              Mode Patroli
            </h1>
            <p className="text-xs text-slate-400">{userName}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasHouse && !offlineMode && (
            <Link
              href="/warga"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Warga</span>
            </Link>
          )}
          {offlineMode ? (
            <button
              type="button"
              onClick={async () => {
                await stopCamera();
                if (onExitOfflineMode) {
                  onExitOfflineMode();
                } else {
                  window.location.assign('/offline');
                }
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Kembali</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar dari akun"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar</span>
            </button>
          )}
        </div>
      </header>

      <main className="space-y-4 p-4">
        <PatrolStatusBanner
          statusData={statusData}
          statusLoaded={statusLoaded}
          liveWibTime={liveWibTime}
          isOnline={isOnline}
          queuedCount={offlineQueue.filter((q) => q.status === 'pending').length}
          syncingQueue={syncingQueue}
        />

        <QrScannerPanel
          scanning={scanning}
          processing={processing}
          torchSupported={torchSupported}
          torchOn={torchOn}
          isOnline={isOnline}
          offlineQueue={offlineQueue}
          syncingQueue={syncingQueue}
          showManual={showManual}
          setShowManual={setShowManual}
          manualCode={manualCode}
          setManualCode={setManualCode}
          onStartCamera={startCamera}
          onStopCamera={stopCamera}
          onToggleTorch={toggleTorch}
          onSyncQueue={() => void syncOfflineQueue()}
          onUpdateQueue={updateQueue}
          onManualSubmit={handleManualSubmit}
        />

        <PatrolChecklist
          loaded={statusLoaded}
          checklist={statusData?.checklist ?? []}
          offlineQueue={offlineQueue}
          filter={filter}
          setFilter={setFilter}
        />
      </main>

      <ScanResultModal
        scanModal={scanModal}
        notes={notes}
        setNotes={setNotes}
        savingNote={savingNote}
        onClose={() => void handleCloseScanModal()}
      />

      {errorToast && (
        <div
          role="alert"
          className="fixed bottom-5 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-slate-900 px-4 py-2.5 text-xs font-medium text-red-200 shadow-lg"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{errorToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorToast(null)}
            className="min-h-11 shrink-0 rounded-lg px-3 text-xs font-medium text-red-300 transition-colors hover:bg-slate-800"
          >
            Tutup
          </button>
        </div>
      )}
    </div>
  );
}
