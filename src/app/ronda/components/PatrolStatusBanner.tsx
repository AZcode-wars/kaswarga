'use client';

import { Clock, Wifi, WifiOff } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import type { PatrolStatusResponse } from '../types';

interface PatrolStatusBannerProps {
  statusData: PatrolStatusResponse | null;
  liveWibTime: string;
  isOnline: boolean;
}

export default function PatrolStatusBanner({
  statusData,
  liveWibTime,
  isOnline,
}: PatrolStatusBannerProps) {
  if (!statusData) {
    return (
      <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-4 w-48 bg-slate-800" />
          <Skeleton className="h-5 w-20 bg-slate-800" />
        </div>
        <Skeleton className="h-3 w-64 bg-slate-800" />
      </div>
    );
  }

  return (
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
            {String(statusData.patrolWindow.startHour).padStart(2, '0')}:00 –{' '}
            {String(statusData.patrolWindow.endHour).padStart(2, '0')}:00 WIB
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
  );
}
