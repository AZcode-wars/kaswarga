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
    <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="relative overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
        <div id="qr-reader" className="min-h-[48px] w-full" />
        {scanning && processing && (
          <div
            aria-live="polite"
            className="pointer-events-none absolute inset-0 z-10"
          >
            <div
              className="absolute inset-x-8 h-0.5 bg-emerald-400"
              style={{
                animation: 'patrol-scan-line 1.4s ease-in-out infinite',
              }}
            />
            <div className="absolute inset-x-0 bottom-3 flex justify-center px-3">
              <div className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/90 px-3.5 py-1.5 text-xs font-medium text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span>Tahan Kamera • Memproses QR</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {!scanning ? (
        <button
          type="button"
          onClick={onStartCamera}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
        >
          <Camera className="h-5 w-5" />
          <span>Buka Kamera Scan QR</span>
        </button>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onStopCamera}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-500"
          >
            <CameraOff className="h-5 w-5" />
            <span>Matikan Kamera</span>
          </button>
          {torchSupported && (
            <button
              type="button"
              onClick={onToggleTorch}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors ${
                torchOn
                  ? 'border-amber-400 bg-amber-400 text-slate-950'
                  : 'border-slate-700 bg-slate-950 text-slate-100 hover:bg-slate-800'
              }`}
            >
              <Flashlight className="h-4 w-4" />
              <span>{torchOn ? 'Mati' : 'Senter'}</span>
            </button>
          )}
        </div>
      )}

      {offlineQueue.length > 0 && (
        <div className="space-y-2.5 rounded-lg border border-amber-500/30 bg-slate-950 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium text-amber-300">
              <CloudOff className="h-4 w-4 shrink-0" />
              <span className="tabular-nums">
                Antrean Offline ({offlineQueue.length})
              </span>
            </div>
            <button
              type="button"
              disabled={syncingQueue || !isOnline}
              onClick={onSyncQueue}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-amber-500 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncingQueue ? 'animate-spin' : ''}`}
              />
              <span>
                {syncingQueue
                  ? 'Menyinkronkan'
                  : isOnline
                    ? 'Sinkronkan'
                    : 'Menunggu Sinyal'}
              </span>
            </button>
          </div>
          <div className="space-y-2">
            {offlineQueue.map((item) => (
              <div
                key={item.clientId}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs text-slate-200">
                    {item.qrToken}
                  </p>
                  <p
                    className={`mt-0.5 text-xs ${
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
                  className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-red-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setShowManual((v) => !v)}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-slate-100"
      >
        <Keyboard className="h-4 w-4" />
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
            className="min-h-11 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 placeholder-slate-500"
          />
          <button
            type="submit"
            disabled={processing || !manualCode.trim()}
            className="min-h-11 rounded-lg bg-emerald-500 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
          >
            Kirim
          </button>
        </form>
      )}
    </div>
  );
}
