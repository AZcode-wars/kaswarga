'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fetchWithTimeout } from '@/lib/fetch-timeout';
import type { KasEntryItem, KasSummaryData } from '@/components/KasTransparencyCard';
import type { ActiveQrisState, TopupHistoryItem, WargaTab } from '../types';

interface UseWargaActionsDeps {
  initialDailyRate: number;
  paymentMode: 'MOCK' | 'MIDTRANS_SANDBOX' | 'MIDTRANS_PRODUCTION';
  setTab: (tab: WargaTab) => void;
}

export function useWargaActions({
  initialDailyRate,
  paymentMode,
  setTab,
}: UseWargaActionsDeps) {
  const router = useRouter();

  const [dailyRate, setDailyRate] = useState(String(initialDailyRate));
  const [rateErr, setRateErr] = useState('');
  const [savingRate, setSavingRate] = useState(false);
  const [toast, setToast] = useState('');

  const [topupAmount, setTopupAmount] = useState('5000');
  const [creatingQris, setCreatingQris] = useState(false);
  const [qrisErr, setQrisErr] = useState('');
  const [activeQris, setActiveQris] = useState<ActiveQrisState | null>(null);
  const [simulatingPay, setSimulatingPay] = useState(false);
  const [syncingTopupId, setSyncingTopupId] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState('');
  const [copiedQrUrl, setCopiedQrUrl] = useState(false);
  const qrContainerRef = useRef<HTMLDivElement | null>(null);

  const [kasSummary, setKasSummary] = useState<KasSummaryData | null>(null);
  const [kasEntries, setKasEntries] = useState<KasEntryItem[]>([]);

  const loadKasSummary = useCallback(async () => {
    try {
      const res = await fetchWithTimeout('/api/kas/summary');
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
      const res = await fetchWithTimeout('/api/warga/rate', {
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
      const res = await fetchWithTimeout('/api/topup/qris', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        },
        body: JSON.stringify({ amount: topupAmount, idempotencyKey }),
      }, 15_000);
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
      const res = await fetchWithTimeout(`/api/topup/${topupId}/sync`, {
        method: 'POST',
      }, 15_000);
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

  return {
    dailyRate,
    setDailyRate,
    rateErr,
    savingRate,
    toast,
    setToast,
    topupAmount,
    setTopupAmount,
    creatingQris,
    qrisErr,
    activeQris,
    setActiveQris,
    simulatingPay,
    syncingTopupId,
    syncFeedback,
    copiedQrUrl,
    qrContainerRef,
    kasSummary,
    kasEntries,
    loadKasSummary,
    handleSaveRate,
    handleCreateQris,
    handleResumeQris,
    handleSyncTopupStatus,
    handleMockPay,
    handleCopySandboxQrUrl,
    handleDownloadQris,
  };
}
