'use client';

import { useEffect, useState } from 'react';
import { QrCode, RefreshCw, ShieldCheck, WifiOff } from 'lucide-react';
import RondaClient from '@/app/ronda/RondaClient';
import {
  STATUS_CACHE_KEY,
  readCachedPatrolSession,
  readOfflineQueue,
  type CachedPatrolSession,
} from '@/app/ronda/lib/patrol-offline';
import { formatWibDateTime } from '@/lib/patrol-date';

export default function OfflineClient() {
  const [ready, setReady] = useState(false);
  const [cachedSession, setCachedSession] =
    useState<CachedPatrolSession | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [hasCachedPatrolStatus, setHasCachedPatrolStatus] = useState(false);
  const [inPatrolMode, setInPatrolMode] = useState(false);
  const [checkingConnection, setCheckingConnection] = useState(false);
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);

  useEffect(() => {
    void Promise.resolve().then(() => {
      setCachedSession(readCachedPatrolSession());
      setPendingCount(
        readOfflineQueue().filter((q) => q.status === 'pending').length
      );
      try {
        setHasCachedPatrolStatus(
          Boolean(window.localStorage.getItem(STATUS_CACHE_KEY))
        );
      } catch {
        setHasCachedPatrolStatus(false);
      }
      setReady(true);
    });
  }, []);

  async function handleRetryConnection() {
    setCheckingConnection(true);
    setRetryFeedback(null);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch('/api/health', {
        cache: 'no-store',
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
      if (res.ok) {
        window.location.assign('/');
        return;
      }
      setRetryFeedback('Server belum merespons. Coba beberapa saat lagi.');
    } catch {
      setRetryFeedback(
        'Masih belum ada koneksi internet. Periksa sinyal lalu coba lagi.'
      );
    } finally {
      setCheckingConnection(false);
    }
  }

  const hasPatrolHistory = Boolean(
    (cachedSession && cachedSession.scheduledDays.length > 0) ||
      hasCachedPatrolStatus ||
      pendingCount > 0
  );

  if (inPatrolMode && hasPatrolHistory) {
    return (
      <RondaClient
        userName={cachedSession?.userName ?? 'Petugas Ronda'}
        hasHouse={cachedSession?.hasHouse ?? false}
        scheduledDays={cachedSession?.scheduledDays}
        offlineMode
        onExitOfflineMode={() => {
          setPendingCount(
            readOfflineQueue().filter((q) => q.status === 'pending').length
          );
          setInPatrolMode(false);
        }}
      />
    );
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-between bg-slate-950 p-6 text-slate-100">
      <header className="flex items-center gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-emerald-400">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-base font-semibold text-slate-100">KasWarga</h1>
          <p className="text-xs text-slate-400">
            {cachedSession ? cachedSession.userName : 'Mode Offline'}
          </p>
        </div>
      </header>

      <main className="my-auto space-y-6 py-8">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
            <WifiOff className="h-6 w-6" />
          </div>

          <h2 className="mt-4 text-lg font-semibold text-slate-100">
            Koneksi Terputus atau Sinyal Lemah
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            {!ready
              ? 'Memeriksa data tersimpan di perangkat...'
              : hasPatrolHistory
                ? 'Anda tetap dapat menjalankan patroli ronda dan menyimpan hasil scan QR ke antrean perangkat.'
                : 'Halaman utama membutuhkan koneksi internet. Tidak ada riwayat jadwal piket ronda yang tersimpan di akun perangkat ini.'}
          </p>

          {ready && pendingCount > 0 && (
            <div className="mt-4 rounded-xl border border-amber-500/30 bg-slate-950 px-3.5 py-2.5 text-xs text-amber-300">
              <span className="font-semibold tabular-nums">{pendingCount}</span>{' '}
              scan ronda tersimpan di antrean perangkat menunggu sinyal.
            </div>
          )}

          {ready && cachedSession?.cachedAt && (
            <p className="mt-3 text-xs tabular-nums text-slate-400">
              Terakhir sinkron: {formatWibDateTime(cachedSession.cachedAt)} WIB
            </p>
          )}
        </div>

        <div className="space-y-3">
          {ready && hasPatrolHistory && (
            <button
              type="button"
              onClick={() => setInPatrolMode(true)}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              <QrCode className="h-5 w-5" />
              <span>Buka Mode Patroli Ronda</span>
            </button>
          )}

          <button
            type="button"
            disabled={checkingConnection}
            onClick={() => void handleRetryConnection()}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${checkingConnection ? 'animate-spin' : ''}`}
            />
            <span>
              {checkingConnection ? 'Memeriksa Koneksi...' : 'Coba Sambung Ulang'}
            </span>
          </button>

          {retryFeedback && (
            <p
              role="status"
              className="rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2.5 text-center text-xs text-amber-300"
            >
              {retryFeedback}
            </p>
          )}
        </div>
      </main>

      <footer className="border-t border-slate-800/80 pt-4 text-center text-xs text-slate-500">
        Data scan offline akan dikirim otomatis saat koneksi kembali normal.
      </footer>
    </div>
  );
}
