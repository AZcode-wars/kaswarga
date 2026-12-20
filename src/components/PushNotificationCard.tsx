'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff, Send } from 'lucide-react';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function unsubscribeCurrentDevicePush(): Promise<void> {
  try {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) return;
    const endpoint = sub.endpoint;
    await sub.unsubscribe().catch(() => {});
    await fetch('/api/push/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint }),
    }).catch(() => {});
  } catch {
    // Ignore errors during logout cleanup
  }
}

export default function PushNotificationCard() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
  const [supported, setSupported] = useState(true);
  const [isIosNonStandalone, setIsIosNonStandalone] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    const canPush =
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;

    void Promise.resolve().then(() => {
      setSupported(canPush);
      if (!canPush) return;

      const ua = navigator.userAgent || '';
      const isIos = /iPad|iPhone|iPod/.test(ua);
      const isStandalone =
        window.matchMedia?.('(display-mode: standalone)').matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      setIsIosNonStandalone(isIos && !isStandalone);
    });

    if (!canPush) return;

    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setSubscribed(Boolean(sub)))
      .catch(() => {});
  }, []);

  if (!supported || !publicKey) {
    return null;
  }

  async function handleEnable() {
    setBusy(true);
    setFeedback(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setFeedback({
          kind: 'err',
          text: 'Izin notifikasi ditolak di browser. Aktifkan lewat pengaturan situs.',
        });
        return;
      }

      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal mengaktifkan notifikasi.');
      }
      setSubscribed(true);
      setFeedback({
        kind: 'ok',
        text: 'Notifikasi berhasil diaktifkan di perangkat ini.',
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal mengaktifkan notifikasi.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleDisable() {
    setBusy(true);
    setFeedback(null);
    try {
      await unsubscribeCurrentDevicePush();
      setSubscribed(false);
      setFeedback({
        kind: 'ok',
        text: 'Notifikasi dinonaktifkan di perangkat ini.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleTest() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/push/test', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengirim tes notifikasi.');
      }
      setFeedback({
        kind: 'ok',
        text: 'Notifikasi uji coba terkirim. Cek layar perangkat Anda.',
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal mengirim tes notifikasi.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          {subscribed ? (
            <Bell className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <BellOff className="h-4 w-4 shrink-0 text-slate-500" />
          )}
          <div>
            <h2 className="text-sm font-bold text-slate-950">
              Notifikasi Perangkat
            </h2>
            <p className="text-xs text-slate-600">
              Pengingat jadwal ronda, saldo tipis, konfirmasi scan, top-up, dan
              laporan kas publik.
            </p>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
            subscribed
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {subscribed ? 'Aktif' : 'Nonaktif'}
        </span>
      </div>

      {isIosNonStandalone && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
          Untuk pengguna iPhone/iPad: pasang aplikasi lewat tombol{' '}
          <strong>Bagikan → Tambahkan ke Layar Utama</strong> agar notifikasi
          push dapat berjalan.
        </p>
      )}

      {feedback && (
        <p
          className={`text-xs font-medium ${
            feedback.kind === 'ok' ? 'text-emerald-700' : 'text-red-700'
          }`}
        >
          {feedback.text}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {!subscribed ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleEnable}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Bell className="h-3.5 w-3.5" />
            <span>{busy ? 'Memproses...' : 'Aktifkan Notifikasi'}</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={handleTest}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Kirim Tes</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleDisable}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              <BellOff className="h-3.5 w-3.5" />
              <span>Nonaktifkan</span>
            </button>
          </>
        )}
      </div>
    </section>
  );
}
