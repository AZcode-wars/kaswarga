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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full border ${
            scanModal.kind === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
              : scanModal.kind === 'queued'
                ? 'border-amber-500/30 bg-amber-500/15 text-amber-400'
                : scanModal.kind === 'archived'
                  ? 'border-red-500/30 bg-red-500/15 text-red-400'
                  : 'border-amber-500/30 bg-amber-500/15 text-amber-400'
          }`}
        >
          {scanModal.kind === 'success' ? (
            <CheckCircle2 className="h-8 w-8" />
          ) : scanModal.kind === 'queued' ? (
            <CloudOff className="h-8 w-8" />
          ) : scanModal.kind === 'archived' ? (
            <Archive className="h-8 w-8" />
          ) : (
            <AlertCircle className="h-8 w-8" />
          )}
        </div>
        <h3 className="mt-4 text-lg font-semibold text-slate-100">
          {scanModal.title}
        </h3>
        <p className="mt-1.5 text-sm text-slate-300">{scanModal.detail}</p>
        {scanModal.amountText && (
          <p
            className={`mt-2.5 inline-block rounded-lg border px-3 py-1.5 text-xs font-medium tabular-nums ${
              scanModal.kind === 'archived'
                ? 'border-red-500/30 bg-red-500/10 text-red-200'
                : scanModal.isZeroBalance
                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            {scanModal.amountText}
          </p>
        )}
        {(scanModal.patrolLogId || scanModal.queuedClientId) && (
          <div className="mt-4 space-y-2.5 text-left">
            <label className="block text-xs font-medium text-slate-300">
              Catatan Patroli (opsional)
            </label>
            <input
              type="text"
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Pagar terkunci aman / lampu mati"
              className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500"
            />
            <div className="flex flex-wrap gap-2">
              {['Aman', 'Pagar terkunci', 'Lampu mati', 'Rumah kosong'].map(
                (chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setNotes(chip)}
                    className={`min-h-11 rounded-lg border px-3 text-xs font-medium transition-colors ${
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
          className={`mt-5 min-h-12 w-full rounded-xl py-3 text-sm font-semibold transition-colors disabled:opacity-50 ${
            scanModal.kind === 'success'
              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
              : scanModal.kind === 'queued'
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : scanModal.kind === 'archived'
                  ? 'bg-red-600 text-white hover:bg-red-500'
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
