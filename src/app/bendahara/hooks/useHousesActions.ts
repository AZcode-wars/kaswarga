'use client';

import { useState } from 'react';
import { fetchWithTimeout } from '@/lib/fetch-timeout';
import type { House } from '../types';

interface UseHousesActionsDeps {
  setError: (msg: string) => void;
  setToast: (msg: string) => void;
  loadHouses: () => Promise<void>;
}

export function useHousesActions({
  setError,
  setToast,
  loadHouses,
}: UseHousesActionsDeps) {
  const [selectedHouseId, setSelectedHouseId] = useState<string | null>(null);
  const [houseSearch, setHouseSearch] = useState('');
  const [houseStatusFilter, setHouseStatusFilter] = useState<
    'ALL' | 'ACTIVE' | 'ARCHIVED'
  >('ALL');

  // Form setoran tunai (di dalam Detail Rumah)
  const [cashAmount, setCashAmount] = useState('5000');

  // Edit Rumah & QR
  const [editHouseNumber, setEditHouseNumber] = useState('');
  const [editOwnerName, setEditOwnerName] = useState('');
  const [editDailyRate, setEditDailyRate] = useState('1000');
  const [savingHouse, setSavingHouse] = useState(false);

  function selectHouse(h: House) {
    setError('');
    setEditHouseNumber(h.houseNumber);
    setEditOwnerName(h.ownerName);
    setEditDailyRate(String(h.dailyRate));
    setSelectedHouseId(h.id);
  }

  async function handleUpdateHouse(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedHouseId) return;
    setError('');
    setSavingHouse(true);
    try {
      const res = await fetch(`/api/houses/${selectedHouseId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          houseNumber: editHouseNumber,
          ownerName: editOwnerName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memperbarui data rumah.');
        return;
      }
      setToast(`Data rumah ${data.house.houseNumber} berhasil diperbarui.`);
      await loadHouses();
    } finally {
      setSavingHouse(false);
    }
  }

  async function handleToggleHouseActive(house: House) {
    setError('');
    const nextActive = house.isActive === false;
    const res = await fetch(`/api/houses/${house.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: nextActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Gagal mengubah status rumah.');
      return;
    }
    setToast(
      nextActive
        ? `Rumah ${house.houseNumber} diaktifkan kembali.`
        : `Rumah ${house.houseNumber} diarsipkan (riwayat kas tetap aman).`
    );
    await loadHouses();
  }

  async function handleRegenerateQr(house: House) {
    if (
      !window.confirm(
        `Buat ulang kode QR untuk rumah ${house.houseNumber}? Stiker QR lama tidak akan berlaku lagi dan perlu dicetak ulang.`
      )
    ) {
      return;
    }
    setError('');
    const res = await fetch(`/api/houses/${house.id}/regenerate-qr`, {
      method: 'POST',
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Gagal membuat ulang kode QR.');
      return;
    }
    setToast(
      `Kode QR baru untuk rumah ${house.houseNumber} berhasil dibuat. Silakan cetak ulang stiker QR.`
    );
    await loadHouses();
  }

  async function handleCashTopup(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedHouseId) return;
    setError('');
    const idempotencyKey =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : undefined;
    try {
      const res = await fetchWithTimeout('/api/topup/cash', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        },
        body: JSON.stringify({
          houseId: selectedHouseId,
          amount: cashAmount,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal mencatat setoran tunai.');
        return;
      }
      setToast(
        `Setoran tunai Rp ${Number(cashAmount).toLocaleString('id-ID')} untuk rumah ${data.house.houseNumber} berhasil.`
      );
      await loadHouses();
    } catch {
      setError('Sinyal terputus atau terlalu lambat. Gagal mencatat setoran tunai.');
    }
  }

  return {
    selectedHouseId,
    setSelectedHouseId,
    houseSearch,
    setHouseSearch,
    houseStatusFilter,
    setHouseStatusFilter,
    cashAmount,
    setCashAmount,
    editHouseNumber,
    setEditHouseNumber,
    editOwnerName,
    setEditOwnerName,
    editDailyRate,
    savingHouse,
    selectHouse,
    handleUpdateHouse,
    handleToggleHouseActive,
    handleRegenerateQr,
    handleCashTopup,
  };
}
