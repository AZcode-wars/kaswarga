'use client';

import { Clock, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import type { PatrolStatusResponse } from '../types';

interface PatrolStatusBannerProps {
  statusData: PatrolStatusResponse | null;
  statusLoaded: boolean;
  liveWibTime: string;
  isOnline: boolean;
  queuedCount: number;
  syncingQueue: boolean;
}

export default function PatrolStatusBanner({
  statusData,
  statusLoaded,
  liveWibTime,
  isOnline,
  queuedCount,
  syncingQueue,
}: PatrolStatusBannerProps) {
  if (!statusLoaded && !statusData) {
    return (
      <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-900 p-4">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-4 w-44 bg-slate-800" />
          <Skeleton className="h-5 w-24 bg-slate-800" />
        </div>
        <Skeleton className="h-3.5 w-60 bg-slate-800" />
      </div>
    );
  }

  const connectionBadge = syncingQueue ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-medium text-emerald-300">
      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
      <span>Menyinkronkan</span>
    </span>
  ) : isOnline ? (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-emerald-500/30 bg-slate-950 px-2.5 py-1 text-xs font-medium text-emerald-300">
      <Wifi className="h-3.5 w-3.5" />
      <span>
        {queuedCount > 0 ? `Online • ${queuedCount} antrean` : 'Online'}
      </span>
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-amber-500/40 bg-slate-950 px-2.5 py-1 text-xs font-medium text-amber-300">
      <WifiOff className="h-3.5 w-3.5" />
      <span>
        {queuedCount > 0 ? `Offline • ${queuedCount} antrean` : 'Offline'}
      </span>
    </span>
  );

  if (!statusData) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs text-slate-200">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-medium text-slate-100">
            <Clock className="h-4 w-4 shrink-0 text-slate-400" />
            <span>Patroli Mode Offline</span>
          </div>
          {liveWibTime && (
            <span className="shrink-0 rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1 font-mono text-xs tabular-nums text-slate-200">
              {liveWibTime} WIB
            </span>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            Daftar rumah belum tersimpan di perangkat. Anda tetap dapat memindai QR atau memasukkan kode rumah.
          </p>
          {connectionBadge}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs text-slate-200">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-medium text-slate-100">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              statusData.withinWindow ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
          <Clock className="h-4 w-4 shrink-0 text-slate-400" />
          <span className="tabular-nums">
            Siklus {statusData.patrolDate} •{' '}
            {String(statusData.patrolWindow.startHour).padStart(2, '0')}:00 –{' '}
            {String(statusData.patrolWindow.endHour).padStart(2, '0')}:00 WIB
          </span>
        </div>
        {liveWibTime && (
          <span className="shrink-0 rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1 font-mono text-xs tabular-nums text-slate-200">
            {liveWibTime} WIB
          </span>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-xs text-slate-400">
          {statusData.testBypass
            ? 'Mode Uji Coba: aturan jadwal & jam ronda diabaikan.'
            : statusData.withinWindow
              ? 'Jam operasional aktif — pindai QR di pagar rumah.'
              : 'Di luar jam operasional ronda (scan akan ditolak server).'}
        </p>
        {connectionBadge}
      </div>
    </div>
  );
}
