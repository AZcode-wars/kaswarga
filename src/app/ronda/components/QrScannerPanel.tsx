'use client';

import {
  Camera,
  CameraOff,
  CloudOff,
  Flashlight,
  Keyboard,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { QueuedScan } from '../types';

interface QrScannerPanelProps {
  scanning: boolean;
  processing: boolean;
  torchSupported: boolean;
  torchOn: boolean;
  isOnline: boolean;
  offlineQueue: QueuedScan[];
  syncingQueue: boolean;
  showManual: boolean;
  setShowManual: React.Dispatch<React.SetStateAction<boolean>>;
  manualCode: string;
  setManualCode: (v: string) => void;
  onStartCamera: () => void;
  onStopCamera: () => void;
  onToggleTorch: () => void;
  onSyncQueue: () => void;
  onUpdateQueue: (next: QueuedScan[]) => void;
  onManualSubmit: (e: React.FormEvent) => void;
}

export default function QrScannerPanel({
  scanning,
  processing,
  torchSupported,
  torchOn,
  isOnline,
  offlineQueue,
  syncingQueue,
  showManual,
  setShowManual,
  manualCode,
  setManualCode,
  onStartCamera,
  onStopCamera,
  onToggleTorch,
  onSyncQueue,
  onUpdateQueue,
  onManualSubmit,
}: QrScannerPanelProps) {
  return (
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
          onClick={onStartCamera}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 py-3 text-base font-bold text-slate-950 transition-colors hover:bg-emerald-400"
        >
          <Camera className="h-5 w-5" />
          <span>Buka Kamera Scan QR</span>
        </button>
      ) : (
        <div className="flex gap-2">
          <button
            onClick={onStopCamera}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 py-3 text-sm font-bold text-white transition-colors hover:bg-red-500"
          >
            <CameraOff className="h-5 w-5" />
            <span>Matikan Kamera</span>
          </button>
          {torchSupported && (
            <button
              type="button"
              onClick={onToggleTorch}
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
              onClick={onSyncQueue}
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
                    onUpdateQueue(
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
        <form onSubmit={onManualSubmit} className="flex gap-2">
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
  );
}
