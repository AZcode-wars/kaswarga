'use client';

import { useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';

interface SuccessToastProps {
  message: string;
  onClose: () => void;
  durationMs?: number;
  offsetDesktop?: boolean;
}

export default function SuccessToast({
  message,
  onClose,
  durationMs = 4000,
  offsetDesktop = false,
}: SuccessToastProps) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, durationMs);
    return () => clearTimeout(t);
  }, [message, onClose, durationMs]);

  if (!message) return null;

  return (
    <div
      role="status"
      className={`fixed bottom-20 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-950 px-4 py-3 text-xs font-semibold text-emerald-50 shadow-lg md:bottom-6 print:hidden ${
        offsetDesktop ? 'md:left-[calc(50%+8rem)]' : ''
      }`}
    >
      <div className="flex items-center gap-2.5">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
        <span>{message}</span>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="shrink-0 rounded px-2 py-0.5 text-[11px] text-emerald-300 hover:bg-emerald-900"
      >
        Tutup
      </button>
    </div>
  );
}
