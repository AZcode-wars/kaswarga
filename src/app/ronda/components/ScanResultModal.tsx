'use client';

import { AlertCircle, Archive, CheckCircle2, CloudOff } from 'lucide-react';
import type { ScanModalState } from '../types';

interface ScanResultModalProps {
  scanModal: ScanModalState | null;
  notes: string;
  setNotes: (v: string) => void;
  savingNote: boolean;
  onClose: () => void;
}

export default function ScanResultModal({
  scanModal,
  notes,
  setNotes,
  savingNote,
  onClose,
}: ScanResultModalProps) {
  if (!scanModal) return null;

  return (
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
          onClick={onClose}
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
  );
}
