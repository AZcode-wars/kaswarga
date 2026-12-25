'use client';

import { useEffect, useState } from 'react';
import { fetchWithTimeout } from '@/lib/fetch-timeout';
import type { KasEntryItem, KasSummaryData } from '@/components/KasTransparencyCard';
import type {
  House,
  ManagedUser,
  PatrolUser,
  PayoutItem,
  Schedule,
  TopupAdminItem,
  TopupStatusFilter,
} from '../types';

export function useBendaharaData() {
  const [houses, setHouses] = useState<House[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [patrolUsers, setPatrolUsers] = useState<PatrolUser[]>([]);
  const [loadingHouses, setLoadingHouses] = useState(true);
  const [loadingSchedules, setLoadingSchedules] = useState(true);
  const [loadingKas, setLoadingKas] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Jam operasional ronda (diisi oleh loadSchedules, juga dipakai PrintQrTab)
  const [patrolStartHour, setPatrolStartHour] = useState(22);
  const [patrolEndHour, setPatrolEndHour] = useState(4);

  // Daftar Top-Up warga (Bendahara)
  const [allTopups, setAllTopups] = useState<TopupAdminItem[]>([]);
  const [topupStatusFilter, setTopupStatusFilter] =
    useState<TopupStatusFilter>('ALL');

  // Daftar semua akun pengguna
  const [allUsers, setAllUsers] = useState<ManagedUser[]>([]);

  // Buku Kas (Double-Bucket Ledger) & Payout PG
  const [kasSummary, setKasSummary] = useState<KasSummaryData | null>(null);
  const [kasEntries, setKasEntries] = useState<KasEntryItem[]>([]);
  const [payouts, setPayouts] = useState<PayoutItem[]>([]);
  const [kasPage, setKasPage] = useState(1);
  const [kasTotalPages, setKasTotalPages] = useState(1);

  async function loadHouses() {
    try {
      const res = await fetchWithTimeout('/api/houses');
      if (res.ok) {
        const data = await res.json();
        setHouses(data.houses);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Gagal memuat daftar rumah.');
      }
    } catch {
      setError('Sinyal terputus atau terlalu lambat saat memuat daftar rumah.');
    } finally {
      setLoadingHouses(false);
    }
  }

  async function loadSchedules() {
    try {
      const [schedRes, hoursRes] = await Promise.all([
        fetchWithTimeout('/api/schedules'),
        fetchWithTimeout('/api/settings/patrol-hours'),
      ]);
      if (schedRes.ok) {
        const data = await schedRes.json();
        setSchedules(data.schedules);
        setPatrolUsers(data.users);
      } else {
        const data = await schedRes.json().catch(() => ({}));
        setError(data.error || 'Gagal memuat daftar warga & jadwal ronda.');
      }
      if (hoursRes.ok) {
        const data = await hoursRes.json();
        setPatrolStartHour(data.startHour);
        setPatrolEndHour(data.endHour);
      }
    } catch {
      setError('Sinyal terputus saat memuat jadwal ronda.');
    } finally {
      setLoadingSchedules(false);
    }
  }

  async function loadUsers() {
    try {
      const res = await fetchWithTimeout('/api/users');
      if (res.ok) {
        const data = await res.json();
        setAllUsers(data.users ?? []);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Gagal memuat daftar akun pengguna.');
      }
    } catch {
      setError('Sinyal terputus saat memuat daftar akun pengguna.');
    }
  }

  async function loadTopups(status = topupStatusFilter) {
    try {
      const qs = status === 'ALL' ? '' : `?status=${status}`;
      const res = await fetchWithTimeout(`/api/topup${qs}`);
      if (res.ok) {
        const data = await res.json();
        setAllTopups(data.topups ?? []);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Gagal memuat daftar top-up warga.');
      }
    } catch {
      setError('Sinyal terputus saat memuat daftar top-up warga.');
    }
  }

  async function loadKas(page = kasPage) {
    try {
      const [kasRes, payoutRes] = await Promise.all([
        fetchWithTimeout(`/api/kas/summary?view=full&page=${page}&limit=30`),
        fetchWithTimeout('/api/kas/payout'),
      ]);
      if (kasRes.ok) {
        const data = await kasRes.json();
        setKasSummary(data.summary);
        setKasEntries(data.entries);
        setKasPage(data.pagination?.page ?? page);
        setKasTotalPages(data.pagination?.totalPages ?? 1);
      } else {
        const data = await kasRes.json().catch(() => ({}));
        setError(data.error || 'Gagal memuat buku kas.');
      }
      if (payoutRes.ok) {
        const data = await payoutRes.json();
        setPayouts(data.payouts ?? []);
      }
    } catch {
      setError('Sinyal terputus saat memuat buku kas.');
    } finally {
      setLoadingKas(false);
    }
  }

  useEffect(() => {
    void Promise.resolve().then(() => {
      loadHouses();
      loadSchedules();
      loadKas();
      loadUsers();
      loadTopups('ALL');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const refreshLive = () => {
      if (document.visibilityState !== 'visible') return;
      void loadHouses();
      void loadKas();
    };

    const timer = setInterval(refreshLive, 25_000);
    window.addEventListener('focus', refreshLive);
    document.addEventListener('visibilitychange', refreshLive);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refreshLive);
      document.removeEventListener('visibilitychange', refreshLive);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kasPage]);

  return {
    houses,
    schedules,
    patrolUsers,
    loadingHouses,
    loadingSchedules,
    loadingKas,
    error,
    setError,
    toast,
    setToast,
    patrolStartHour,
    setPatrolStartHour,
    patrolEndHour,
    setPatrolEndHour,
    allTopups,
    topupStatusFilter,
    setTopupStatusFilter,
    allUsers,
    kasSummary,
    kasEntries,
    payouts,
    kasPage,
    kasTotalPages,
    loadHouses,
    loadSchedules,
    loadUsers,
    loadTopups,
    loadKas,
  };
}
