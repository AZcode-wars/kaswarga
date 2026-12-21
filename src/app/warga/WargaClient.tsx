'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Copy,
  Download,
  Home,
  LogOut,
  QrCode,
  RefreshCw,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import KasTransparencyCard, {
  KasEntryItem,
  KasSummaryData,
} from '@/components/KasTransparencyCard';
import ChangePinCard from '@/components/ChangePinCard';
import PushNotificationCard, {
  unsubscribeCurrentDevicePush,
} from '@/components/PushNotificationCard';
import CurrencyInput from '@/components/CurrencyInput';
import TonightPatrolCard from '@/components/TonightPatrolCard';
import { Skeleton } from '@/components/ui/skeleton';
import SuccessToast from '@/components/SuccessToast';
import { formatWibDateTime } from '@/lib/patrol-date';

interface PatrolHistoryItem {
  id: string;
  patrolDate: string;
  amountCollected: number;
  notes: string | null;
  scannedAt: string;
  patrolUserName: string;
}

interface TopupHistoryItem {
  id: string;
  amount: number;
  pgFee: number;
  channel: string;
  status: string;
  pgReference: string | null;
  qrString: string | null;
  qrUrl: string | null;
  expiresAt: string | null;
  createdAt: string;
  paidAt: string | null;
}

interface WargaClientProps {
  userName: string;
  canPatrolToday: boolean;
  isBendahara?: boolean;
  paymentMode: 'MOCK' | 'MIDTRANS_SANDBOX' | 'MIDTRANS_PRODUCTION';
  house: {
    id: string;
    houseNumber: string;
    ownerName: string;
    activeBalance: number;
    dailyRate: number;
  } | null;
  patrolHistory: PatrolHistoryItem[];
  topupHistory: TopupHistoryItem[];
}

type WargaTab = 'home' | 'topup' | 'kas' | 'settings';

export default function WargaClient({
  userName,
  canPatrolToday,
  isBendahara = false,
  paymentMode,
  house,
  patrolHistory,
  topupHistory,
}: WargaClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<WargaTab>('home');

  const [dailyRate, setDailyRate] = useState(String(house?.dailyRate ?? 1000));
  const [rateErr, setRateErr] = useState('');
  const [savingRate, setSavingRate] = useState(false);
  const [toast, setToast] = useState('');

  const [topupAmount, setTopupAmount] = useState('5000');
  const [creatingQris, setCreatingQris] = useState(false);
  const [qrisErr, setQrisErr] = useState('');
  const [activeQris, setActiveQris] = useState<{
    id: string;
    amount: number;
    pgReference: string;
    qrString: string | null;
    qrUrl: string | null;
    status: string;
    mode: 'MOCK' | 'MIDTRANS_SANDBOX' | 'MIDTRANS_PRODUCTION';
  } | null>(null);
  const [simulatingPay, setSimulatingPay] = useState(false);
  const [syncingTopupId, setSyncingTopupId] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState('');
  const [copiedQrUrl, setCopiedQrUrl] = useState(false);
  const qrContainerRef = useRef<HTMLDivElement | null>(null);

  const [kasSummary, setKasSummary] = useState<KasSummaryData | null>(null);
  const [kasEntries, setKasEntries] = useState<KasEntryItem[]>([]);

  const loadKasSummary = useCallback(async () => {
    try {
      const res = await fetch('/api/kas/summary');
      if (res.ok) {
        const data = await res.json();
        setKasSummary(data.summary);
        setKasEntries(data.entries);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => loadKasSummary());
  }, [loadKasSummary]);

  useEffect(() => {
    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadKasSummary();
        router.refresh();
      }
    };
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    return () => {
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [loadKasSummary, router]);

  useEffect(() => {
    if (!activeQris || activeQris.status !== 'PENDING') return;

    const timer = setInterval(async () => {
      const res = await fetch(`/api/topup/${activeQris.id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.transaction.status !== 'PENDING') {
          setActiveQris((prev) =>
            prev ? { ...prev, status: data.transaction.status } : null
          );
          if (data.transaction.status === 'PAID') {
            setToast('Pembayaran berhasil! Saldo sudah bertambah.');
            void loadKasSummary();
          }
          router.refresh();
        }
      }
    }, 3000);

    return () => clearInterval(timer);
  }, [activeQris, loadKasSummary, router]);

  async function handleSaveRate(e: React.FormEvent) {
    e.preventDefault();
    setRateErr('');
    setSavingRate(true);
    try {
      const res = await fetch('/api/warga/rate', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dailyRate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRateErr(data.error || 'Gagal menyimpan tarif.');
        return;
      }
      setToast(
        `Tarif diubah menjadi Rp ${data.house.dailyRate.toLocaleString('id-ID')}/malam.`
      );
      router.refresh();
    } catch {
      setRateErr('Gagal terhubung ke server.');
    } finally {
      setSavingRate(false);
    }
  }

  async function handleCreateQris(e: React.FormEvent) {
    e.preventDefault();
    setQrisErr('');
    setSyncFeedback('');
    setCreatingQris(true);
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : undefined;
      const res = await fetch('/api/topup/qris', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        },
        body: JSON.stringify({ amount: topupAmount, idempotencyKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQrisErr(data.error || 'Gagal membuat QRIS.');
        return;
      }
      setActiveQris({
        id: data.transaction.id,
        amount: data.transaction.amount,
        pgReference: data.transaction.pgReference,
        qrString: data.qrString ?? null,
        qrUrl: data.qrUrl ?? null,
        status: data.transaction.status,
        mode: data.mode,
      });
    } catch {
      setQrisErr('Gagal terhubung ke server.');
    } finally {
      setCreatingQris(false);
    }
  }

  function handleResumeQris(item: TopupHistoryItem) {
    setQrisErr('');
    setSyncFeedback('');
    setActiveQris({
      id: item.id,
      amount: item.amount,
      pgReference: item.pgReference || item.id,
      qrString: item.qrString,
      qrUrl: item.qrUrl,
      status: item.status,
      mode: paymentMode,
    });
    setTab('topup');
  }

  async function handleSyncTopupStatus(topupId: string) {
    setSyncingTopupId(topupId);
    setSyncFeedback('');
    setQrisErr('');
    try {
      const res = await fetch(`/api/topup/${topupId}/sync`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setSyncFeedback(data.error || 'Gagal memeriksa status pembayaran.');
        return;
      }
      const newStatus = data.result?.newStatus as string | undefined;
      if (newStatus && activeQris?.id === topupId) {
        setActiveQris((prev) =>
          prev ? { ...prev, status: newStatus } : null
        );
      }
      if (newStatus === 'PAID') {
        setToast('Pembayaran terkonfirmasi! Saldo sudah bertambah.');
      } else if (newStatus === 'EXPIRED') {
        setSyncFeedback('Tagihan QRIS sudah kedaluwarsa atau dibatalkan.');
      } else {
        setSyncFeedback('Pembayaran masih menunggu konfirmasi.');
      }
      router.refresh();
    } catch {
      setSyncFeedback('Gagal terhubung ke server saat cek status.');
    } finally {
      setSyncingTopupId(null);
    }
  }

  async function handleMockPay() {
    if (!activeQris) return;
    setSimulatingPay(true);
    try {
      const res = await fetch('/api/topup/mock-pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactionId: activeQris.id }),
      });
      if (res.ok) {
        setActiveQris((prev) => (prev ? { ...prev, status: 'PAID' } : null));
        setToast('Pembayaran berhasil! Saldo sudah bertambah.');
        router.refresh();
      }
    } finally {
      setSimulatingPay(false);
    }
  }

  async function handleLogout() {
    await unsubscribeCurrentDevicePush();
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  async function handleCopySandboxQrUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedQrUrl(true);
      setToast('URL QR Midtrans Sandbox tersalin.');
      setTimeout(() => setCopiedQrUrl(false), 2500);
    } catch {
      setSyncFeedback('Gagal menyalin URL QR.');
    }
  }

  function handleDownloadQris() {
    if (!activeQris) return;
    const svg = qrContainerRef.current?.querySelector('svg');
    if (!svg) {
      if (activeQris.qrUrl) {
        window.open(activeQris.qrUrl, '_blank', 'noopener,noreferrer');
      }
      return;
    }

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svg);
    const svgBlob = new Blob([svgStr], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const blobUrl = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const size = 512;
      const padding = 40;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(
          img,
          padding,
          padding,
          size - padding * 2,
          size - padding * 2
        );
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `qris-kaswarga-${activeQris.id.slice(-8)}.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
      URL.revokeObjectURL(blobUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(blobUrl);
      if (activeQris.qrUrl) {
        window.open(activeQris.qrUrl, '_blank', 'noopener,noreferrer');
      }
    };
    img.src = blobUrl;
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
            <Link
              href="/ronda"
              className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              <QrCode className="h-5 w-5" />
              <span>Buka Mode Patroli Ronda</span>
            </Link>
          </div>
        )}

        {/* TAB 1: BERANDA */}
        {tab === 'home' && house && (
          <>
            {/* Hero Balance Card */}
            <section className="rounded-xl bg-slate-900 p-5 text-white shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">
                  Rumah {house.houseNumber} — {house.ownerName}
                </span>
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  {remainingNights} malam tersisa
                </span>
              </div>
              <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
                Rp {house.activeBalance.toLocaleString('id-ID')}
              </p>
              <p className="mt-1 text-xs text-slate-300 tabular-nums">
                Tarif aktif: Rp {house.dailyRate.toLocaleString('id-ID')} / malam
              </p>

              <button
                type="button"
                onClick={() => setTab('topup')}
                className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-slate-100"
              >
                <Wallet className="h-4 w-4" />
                <span>Isi Saldo via QRIS</span>
              </button>
            </section>

            {!kasSummary ? (
              <div className="rounded-xl bg-slate-900 p-4 text-white">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3.5 w-44 bg-slate-700" />
                  <Skeleton className="h-6 w-20 rounded-full bg-slate-700" />
                </div>
                <Skeleton className="mt-3 h-7 w-32 bg-slate-700" />
                <Skeleton className="mt-2 h-3 w-52 bg-slate-800" />
              </div>
            ) : (
              kasSummary.tonightPatrol && (
                <TonightPatrolCard data={kasSummary.tonightPatrol} />
              )
            )}

            {/* Riwayat Scan Ronda */}
            <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-bold text-slate-950">
                Riwayat Ronda Rumah ({patrolHistory.length})
              </h2>
              {patrolHistory.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Belum ada riwayat patroli.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {patrolHistory.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between py-2.5 text-xs"
                    >
                      <div className="flex items-start gap-2.5">
                        <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                        <div>
                          <p className="font-semibold text-slate-900">
                            {log.patrolDate.slice(0, 10)} • {log.patrolUserName}
                          </p>
                          <p className="text-slate-500">
                            {formatWibDateTime(log.scannedAt)} WIB
                            {log.notes ? ` • "${log.notes}"` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="font-bold text-slate-900 tabular-nums">
                        -Rp {log.amountCollected.toLocaleString('id-ID')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Riwayat Top-Up */}
            <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-bold text-slate-950">
                Riwayat Top-Up ({topupHistory.length})
              </h2>
              {syncFeedback && (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  {syncFeedback}
                </p>
              )}
              {topupHistory.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Belum ada riwayat top-up.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {topupHistory.map((t) => {
                    const isPendingQris =
                      t.channel === 'QRIS_PG' && t.status === 'PENDING';
                    const canResume =
                      isPendingQris && Boolean(t.qrString || t.qrUrl);
                    return (
                      <div key={t.id} className="space-y-2 py-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-start gap-2.5">
                            <ArrowDownLeft
                              className={`mt-0.5 h-4 w-4 shrink-0 ${
                                t.status === 'PAID'
                                  ? 'text-emerald-600'
                                  : t.status === 'PENDING'
                                    ? 'text-amber-600'
                                    : 'text-slate-400'
                              }`}
                            />
                            <div>
                              <p className="font-semibold text-slate-900">
                                {t.channel === 'QRIS_PG'
                                  ? 'QRIS Otomatis'
                                  : 'Tunai Bendahara'}
                              </p>
                              <p className="text-slate-500">
                                {formatWibDateTime(t.createdAt)} WIB{' '}
                                •{' '}
                                <span
                                  className={`font-semibold ${
                                    t.status === 'PAID'
                                      ? 'text-emerald-700'
                                      : t.status === 'PENDING'
                                        ? 'text-amber-700'
                                        : 'text-slate-500'
                                  }`}
                                >
                                  {t.status}
                                </span>
                              </p>
                            </div>
                          </div>
                          <span
                            className={`font-bold tabular-nums ${
                              t.status === 'PAID'
                                ? 'text-emerald-700'
                                : 'text-slate-600'
                            }`}
                          >
                            +Rp {t.amount.toLocaleString('id-ID')}
                          </span>
                        </div>
                        {isPendingQris && (
                          <div className="flex flex-wrap gap-2 pl-6">
                            {canResume && (
                              <button
                                type="button"
                                onClick={() => handleResumeQris(t)}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                              >
                                <QrCode className="h-3.5 w-3.5" />
                                <span>Lanjutkan Bayar</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={syncingTopupId === t.id}
                              onClick={() => handleSyncTopupStatus(t.id)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                              <RefreshCw
                                className={`h-3.5 w-3.5 ${
                                  syncingTopupId === t.id ? 'animate-spin' : ''
                                }`}
                              />
                              <span>
                                {syncingTopupId === t.id
                                  ? 'Memeriksa...'
                                  : 'Cek Status'}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {/* TAB 2: TOP-UP QRIS */}
        {tab === 'topup' && house && (
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <h2 className="text-base font-bold text-slate-950">
                Top-Up Saldo via QRIS
              </h2>
              <p className="text-xs text-slate-600">
                Saldo langsung aktif otomatis setelah pembayaran berhasil.
              </p>
            </div>

            {!activeQris ? (
              <form onSubmit={handleCreateQris} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    '5000',
                    '10000',
                    '15000',
                    '20000',
                    '25000',
                    '30000',
                    '35000',
                    '40000',
                    '45000',
                    '50000',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTopupAmount(preset)}
                      className={`min-h-[44px] rounded-lg border text-xs font-bold tabular-nums transition-colors ${
                        topupAmount === preset
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      Rp {Number(preset).toLocaleString('id-ID')}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nominal Top-Up (min Rp 1.000)
                  </label>
                  <CurrencyInput
                    value={topupAmount}
                    onChange={setTopupAmount}
                    placeholder="5.000"
                    className="mt-1"
                    required
                  />
                </div>
                {qrisErr && (
                  <p className="text-xs font-medium text-red-700">{qrisErr}</p>
                )}
                <button
                  type="submit"
                  disabled={creatingQris}
                  className="min-h-[48px] w-full rounded-lg bg-slate-900 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
                >
                  {creatingQris ? 'Membuat QRIS...' : 'Bayar via QRIS'}
                </button>
              </form>
            ) : (
              <div className="space-y-3 text-center">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-600">Nominal Pembayaran</p>
                  <p className="text-xl font-extrabold text-slate-950 tabular-nums">
                    Rp {activeQris.amount.toLocaleString('id-ID')}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Ref: {activeQris.pgReference} • Status:{' '}
                    <strong className="text-slate-800">{activeQris.status}</strong>
                  </p>
                </div>

                {activeQris.status === 'PENDING' ? (
                  <>
                    <div
                      ref={qrContainerRef}
                      className="flex justify-center rounded-lg border border-slate-200 bg-white p-4"
                    >
                      {activeQris.qrString ? (
                        <QRCodeSVG value={activeQris.qrString} size={180} />
                      ) : activeQris.qrUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={activeQris.qrUrl}
                          alt="QRIS Pembayaran Midtrans"
                          className="h-[180px] w-[180px] object-contain"
                        />
                      ) : (
                        <p className="text-xs text-red-600">
                          QRIS tidak tersedia.
                        </p>
                      )}
                    </div>
                    <p className="text-xs text-slate-600">
                      Scan QRIS di atas dengan M-Banking / E-Wallet Anda.
                    </p>
                    {(activeQris.qrString || activeQris.qrUrl) && (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={handleDownloadQris}
                          className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Unduh QRIS (.png)</span>
                        </button>
                        {activeQris.mode === 'MIDTRANS_SANDBOX' &&
                          activeQris.qrUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopySandboxQrUrl(activeQris.qrUrl!)
                              }
                              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              <span>
                                {copiedQrUrl
                                  ? 'URL QR Tersalin!'
                                  : 'Salin URL QR Simulator (Sandbox)'}
                              </span>
                            </button>
                          )}
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={syncingTopupId === activeQris.id}
                      onClick={() => handleSyncTopupStatus(activeQris.id)}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          syncingTopupId === activeQris.id ? 'animate-spin' : ''
                        }`}
                      />
                      <span>
                        {syncingTopupId === activeQris.id
                          ? 'Memeriksa status...'
                          : 'Cek Status Pembayaran'}
                      </span>
                    </button>
                    {syncFeedback && (
                      <p className="text-xs text-slate-600">{syncFeedback}</p>
                    )}
                    {activeQris.mode === 'MOCK' && (
                      <button
                        type="button"
                        onClick={handleMockPay}
                        disabled={simulatingPay}
                        className="min-h-[48px] w-full rounded-lg bg-emerald-600 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {simulatingPay
                          ? 'Memproses Webhook...'
                          : 'Simulasikan Bayar Sukses (Mock Mode)'}
                      </button>
                    )}
                  </>
                ) : activeQris.status === 'PAID' ? (
                  <div className="flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                    <span>Pembayaran berhasil! Saldo sudah bertambah.</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
                    <span>
                      Tagihan QRIS sudah kedaluwarsa atau dibatalkan. Silakan
                      buat top-up baru.
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setActiveQris(null)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Buat Top-Up Baru / Tutup
                </button>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: TRANSPARANSI KAS RT */}
        {tab === 'kas' && (
          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-950">
              Laporan Transparansi Kas RT
            </h2>
            {kasSummary ? (
              <KasTransparencyCard summary={kasSummary} entries={kasEntries} />
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {[0, 1].map((i) => (
                    <div
                      key={i}
                      className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5"
                    >
                      <Skeleton className="h-3 w-24" />
                      <Skeleton className="h-6 w-28" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  ))}
                </div>
                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                  <Skeleton className="h-4 w-36" />
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between border-t border-slate-100 pt-3"
                    >
                      <div className="space-y-1.5">
                        <Skeleton className="h-3.5 w-44" />
                        <Skeleton className="h-3 w-28" />
                      </div>
                      <Skeleton className="h-4 w-20" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 4: PENGATURAN */}
        {tab === 'settings' && (
          <section className="space-y-4">
            <h2 className="text-base font-bold text-slate-950">Pengaturan</h2>
            {house && (
              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-slate-700" />
                  <h2 className="text-sm font-bold text-slate-950">
                    Tarif Jimpitan Per Malam
                  </h2>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Kelipatan Rp 500. Dipotong hanya saat rumah dipindai petugas
                  ronda.
                </p>
                <form onSubmit={handleSaveRate} className="mt-3 flex gap-2">
                  <CurrencyInput
                    ariaLabel="Tarif jimpitan per malam"
                    value={dailyRate}
                    onChange={setDailyRate}
                    placeholder="1.000"
                    className="w-full"
                    required
                  />
                  <button
                    type="submit"
                    disabled={savingRate}
                    className="min-h-[44px] shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
                  >
                    {savingRate ? '...' : 'Simpan'}
                  </button>
                </form>
                {rateErr && (
                  <p className="mt-2 text-xs font-medium text-red-700">
                    {rateErr}
                  </p>
                )}
              </section>
            )}
            <PushNotificationCard />
            <ChangePinCard />
          </section>
        )}
      </main>

      {/* Toast Sukses */}
      <SuccessToast message={toast} onClose={() => setToast('')} />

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
            void loadKasSummary();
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
