'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Home,
  LogOut,
  QrCode,
  Settings,
  ShieldAlert,
  Wallet,
} from 'lucide-react';
import { unsubscribeCurrentDevicePush } from '@/components/PushNotificationCard';
import SuccessToast from '@/components/SuccessToast';
import OfflineSyncBanner from '@/components/OfflineSyncBanner';
import {
  clearCachedPatrolSession,
  writeCachedPatrolSession,
} from '@/app/ronda/lib/patrol-offline';
import { useWargaActions } from './hooks/useWargaActions';
import WargaHomeTab from './components/tabs/WargaHomeTab';
import WargaTopupTab from './components/tabs/WargaTopupTab';
import WargaKasTab from './components/tabs/WargaKasTab';
import WargaSettingsTab from './components/tabs/WargaSettingsTab';
import type { WargaClientProps, WargaTab } from './types';

export default function WargaClient({
  userName,
  hasHouse,
  canPatrolToday,
  scheduledDays,
  isBendahara = false,
  paymentMode,
  house,
  patrolHistory,
  topupHistory,
}: WargaClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<WargaTab>('home');

  useEffect(() => {
    const days =
      Array.isArray(scheduledDays) && scheduledDays.length > 0
        ? scheduledDays
        : canPatrolToday
          ? [0, 1, 2, 3, 4, 5, 6]
          : [];
    writeCachedPatrolSession({
      userName,
      hasHouse: hasHouse ?? Boolean(house),
      scheduledDays: days,
      cachedAt: new Date().toISOString(),
    });
  }, [canPatrolToday, hasHouse, house, scheduledDays, userName]);

  const ctrl = useWargaActions({
    initialDailyRate: house?.dailyRate ?? 1000,
    paymentMode,
    setTab,
  });

  async function handleLogout() {
    clearCachedPatrolSession();
    await unsubscribeCurrentDevicePush();
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const remainingNights = house
    ? Math.floor(house.activeBalance / house.dailyRate)
    : 0;

  return (
    <div className="mx-auto min-h-screen w-full max-w-md bg-slate-50 pb-24">
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <img
            src="/logo-mark.svg"
            alt="Logo KasWarga"
            className="h-8 w-8 shrink-0 object-contain"
          />
          <div>
            <h1 className="text-base font-bold leading-tight text-slate-950">
              KasWarga
            </h1>
            <p className="text-xs text-slate-600">{userName}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          aria-label="Keluar dari akun"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Keluar</span>
        </button>
      </header>

      <main className="space-y-4 p-4">
        <OfflineSyncBanner />

        {isBendahara && (
          <Link
            href="/bendahara"
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-900 shadow-2xs transition-colors hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Dashboard Bendahara</span>
          </Link>
        )}

        {/* Banner Mode Ronda jika terjadwal */}
        {canPatrolToday && (
          <div className="rounded-xl border border-emerald-700 bg-slate-950 p-4 text-white shadow-sm">
            <div className="flex items-center gap-2 text-emerald-400">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <p className="text-xs font-bold uppercase tracking-wide">
                Jadwal Piket Ronda Malam Ini Aktif
              </p>
            </div>
            <a
              href="/ronda"
              className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              <QrCode className="h-5 w-5" />
              <span>Buka Mode Patroli Ronda</span>
            </a>
          </div>
        )}

        {tab === 'home' && house && (
          <WargaHomeTab
            house={house}
            remainingNights={remainingNights}
            kasSummary={ctrl.kasSummary}
            patrolHistory={patrolHistory}
            topupHistory={topupHistory}
            syncFeedback={ctrl.syncFeedback}
            syncingTopupId={ctrl.syncingTopupId}
            onGoTopup={() => setTab('topup')}
            onResumeQris={ctrl.handleResumeQris}
            onSyncTopupStatus={(id) => void ctrl.handleSyncTopupStatus(id)}
          />
        )}

        {tab === 'topup' && house && (
          <WargaTopupTab
            topupAmount={ctrl.topupAmount}
            setTopupAmount={ctrl.setTopupAmount}
            creatingQris={ctrl.creatingQris}
            qrisErr={ctrl.qrisErr}
            activeQris={ctrl.activeQris}
            simulatingPay={ctrl.simulatingPay}
            syncingTopupId={ctrl.syncingTopupId}
            syncFeedback={ctrl.syncFeedback}
            copiedQrUrl={ctrl.copiedQrUrl}
            qrContainerRef={ctrl.qrContainerRef}
            onCreateQris={ctrl.handleCreateQris}
            onDownloadQris={ctrl.handleDownloadQris}
            onCopySandboxQrUrl={(url) => void ctrl.handleCopySandboxQrUrl(url)}
            onSyncTopupStatus={(id) => void ctrl.handleSyncTopupStatus(id)}
            onMockPay={ctrl.handleMockPay}
            onResetQris={() => ctrl.setActiveQris(null)}
          />
        )}

        {tab === 'kas' && (
          <WargaKasTab
            kasSummary={ctrl.kasSummary}
            kasEntries={ctrl.kasEntries}
          />
        )}

        {tab === 'settings' && (
          <WargaSettingsTab
            hasHouse={Boolean(house)}
            dailyRate={ctrl.dailyRate}
            setDailyRate={ctrl.setDailyRate}
            savingRate={ctrl.savingRate}
            rateErr={ctrl.rateErr}
            onSaveRate={ctrl.handleSaveRate}
          />
        )}
      </main>

      {/* Toast Sukses */}
      <SuccessToast message={ctrl.toast} onClose={() => ctrl.setToast('')} />

      {/* Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi Warga"
        className="fixed bottom-0 left-1/2 z-20 grid w-full max-w-md -translate-x-1/2 grid-cols-4 border-t border-slate-200 bg-white px-2 py-1.5"
      >
        <button
          type="button"
          onClick={() => setTab('home')}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-semibold transition-colors ${
            tab === 'home'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Home className="h-4 w-4" />
          <span>Beranda</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('topup')}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-semibold transition-colors ${
            tab === 'topup'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Wallet className="h-4 w-4" />
          <span>Top-Up</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('kas');
            void ctrl.loadKasSummary();
          }}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-semibold transition-colors ${
            tab === 'kas'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Kas RT</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-semibold transition-colors ${
            tab === 'settings'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Settings className="h-4 w-4" />
          <span>Pengaturan</span>
        </button>
      </nav>
    </div>
  );
}
