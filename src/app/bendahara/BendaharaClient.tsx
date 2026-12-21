'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Home,
  Info,
  KeyRound,
  LogOut,
  Pencil,
  Printer,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users,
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
import ReceiptDropzone, { UploadStatus } from '@/components/ReceiptDropzone';
import QrStickerCard from '@/components/QrStickerCard';
import CurrencyInput from '@/components/CurrencyInput';
import TonightPatrolCard from '@/components/TonightPatrolCard';
import { Skeleton } from '@/components/ui/skeleton';
import SuccessToast from '@/components/SuccessToast';
import { DAY_NAMES_ID, formatWibDateTime } from '@/lib/patrol-date';

interface House {
  id: string;
  houseNumber: string;
  ownerName: string;
  qrToken: string;
  activeBalance: number;
  dailyRate: number;
  isActive?: boolean;
  users: { id: string; name: string; phone: string; role: string }[];
}

interface ManagedUser {
  id: string;
  name: string;
  phone: string;
  role: 'WARGA' | 'BENDAHARA';
  houseId: string | null;
  isActive: boolean;
  createdAt?: string;
  house: { houseNumber: string } | null;
}

interface TopupAdminItem {
  id: string;
  houseId: string;
  houseNumber: string;
  ownerName: string;
  amount: number;
  pgFee: number;
  channel: string;
  status: 'PENDING' | 'PAID' | 'EXPIRED';
  pgReference: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  createdByName: string;
  createdAt: string;
}

interface PatrolUser {
  id: string;
  name: string;
  phone: string;
  role: string;
  house: { houseNumber: string } | null;
}

interface Schedule {
  id: string;
  dayOfWeek: number;
  userId: string;
  user: PatrolUser;
}

interface PayoutItem {
  id: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  status: 'REQUESTED' | 'PROCESSING' | 'SETTLED' | 'FAILED';
  proofUrl: string | null;
  notes: string | null;
  failureReason: string | null;
  requestedByName: string;
  processedAt: string | null;
  settledAt: string | null;
  failedAt: string | null;
  createdAt: string;
}

type TabKey = 'houses' | 'accounts' | 'schedules' | 'print' | 'kas' | 'settings';

export default function BendaharaClient({
  userName,
  canPatrolToday = false,
  hasHouse = false,
  isProduction = false,
}: {
  userName: string;
  canPatrolToday?: boolean;
  hasHouse?: boolean;
  isProduction?: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>('houses');
  const [selectedHouseId, setSelectedHouseId] = useState<string | null>(null);
  const [houseSearch, setHouseSearch] = useState('');
  const [houseStatusFilter, setHouseStatusFilter] = useState<
    'ALL' | 'ACTIVE' | 'ARCHIVED'
  >('ALL');
  const [houses, setHouses] = useState<House[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [patrolUsers, setPatrolUsers] = useState<PatrolUser[]>([]);
  const [loadingHouses, setLoadingHouses] = useState(true);
  const [loadingSchedules, setLoadingSchedules] = useState(true);
  const [loadingKas, setLoadingKas] = useState(true);
  const [error, setError] = useState('');

  // Form tambah rumah
  const [houseNumber, setHouseNumber] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');

  // Form setoran tunai (di dalam Detail Rumah)
  const [cashAmount, setCashAmount] = useState('5000');

  // Edit Rumah & QR
  const [editHouseNumber, setEditHouseNumber] = useState('');
  const [editOwnerName, setEditOwnerName] = useState('');
  const [editDailyRate, setEditDailyRate] = useState('1000');
  const [savingHouse, setSavingHouse] = useState(false);

  // Jam operasional ronda
  const [patrolStartHour, setPatrolStartHour] = useState(22);
  const [patrolEndHour, setPatrolEndHour] = useState(4);
  const [savingHours, setSavingHours] = useState(false);
  const [showPatrolHoursInfo, setShowPatrolHoursInfo] = useState(false);
  const [showScheduleInfo, setShowScheduleInfo] = useState(false);
  const [addingSchedule, setAddingSchedule] = useState(false);
  const [confirmAddScheduleOpen, setConfirmAddScheduleOpen] = useState(false);
  const [deleteScheduleTarget, setDeleteScheduleTarget] = useState<{
    id: string;
    userName: string;
    dayName: string;
  } | null>(null);
  const [deletingScheduleId, setDeletingScheduleId] = useState<string | null>(
    null
  );

  // Daftar Top-Up warga (Bendahara)
  const [allTopups, setAllTopups] = useState<TopupAdminItem[]>([]);
  const [topupStatusFilter, setTopupStatusFilter] = useState<'ALL' | 'PENDING' | 'PAID' | 'EXPIRED'>('ALL');
  const [syncingTopupId, setSyncingTopupId] = useState<string | null>(null);

  // Modal Batalkan / Koreksi (pengeluaran atau setoran tunai)
  const [voidTarget, setVoidTarget] = useState<{
    kind: 'expense' | 'cash_topup';
    id: string;
    label: string;
  } | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [submittingVoid, setSubmittingVoid] = useState(false);

  // Daftar semua akun pengguna
  const [allUsers, setAllUsers] = useState<ManagedUser[]>([]);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');
  const [editUserRole, setEditUserRole] = useState<'WARGA' | 'BENDAHARA'>('WARGA');
  const [editUserHouseId, setEditUserHouseId] = useState('');
  const [savingUser, setSavingUser] = useState(false);

  // Form jadwal ronda (0 = Ahad, 1 = Senin, ..., 6 = Sabtu)
  const [scheduleDay, setScheduleDay] = useState<number>(1);
  const [scheduleUserIds, setScheduleUserIds] = useState<string[]>([]);

  // Buku Kas (Double-Bucket Ledger), Payout PG & Pengeluaran
  const [kasSummary, setKasSummary] = useState<KasSummaryData | null>(null);
  const [kasEntries, setKasEntries] = useState<KasEntryItem[]>([]);
  const [payouts, setPayouts] = useState<PayoutItem[]>([]);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutBankName, setPayoutBankName] = useState('BRI');
  const [payoutAccountNumber, setPayoutAccountNumber] = useState('');
  const [payoutAccountHolder, setPayoutAccountHolder] = useState('Kas RT 01');
  const [settlingPayoutId, setSettlingPayoutId] = useState<string | null>(null);
  const [settleProofFile, setSettleProofFile] = useState<File | null>(null);
  const [failingPayoutId, setFailingPayoutId] = useState<string | null>(null);
  const [failReason, setFailReason] = useState('');
  const [updatingPayout, setUpdatingPayout] = useState(false);
  const [expenseSource, setExpenseSource] = useState<'CASH_HAND' | 'DIGITAL_PG'>(
    'CASH_HAND'
  );
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');
  const [expenseFile, setExpenseFile] = useState<File | null>(null);
  const [expenseIsPublic, setExpenseIsPublic] = useState(false);
  const [expenseUploadStatus, setExpenseUploadStatus] =
    useState<UploadStatus>('idle');
  const [kasPage, setKasPage] = useState(1);
  const [kasTotalPages, setKasTotalPages] = useState(1);

  // Manajemen Akun Pengguna
  const [newUserName, setNewUserName] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserRole, setNewUserRole] = useState<'WARGA' | 'BENDAHARA'>('WARGA');
  const [newUserHouseId, setNewUserHouseId] = useState('');
  const [newUserPin, setNewUserPin] = useState('123456');
  const [resetPinTarget, setResetPinTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [resettingPin, setResettingPin] = useState(false);
  const [toast, setToast] = useState('');

  async function loadHouses() {
    try {
      const res = await fetch('/api/houses');
      if (res.ok) {
        const data = await res.json();
        setHouses(data.houses);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Gagal memuat daftar rumah.');
      }
    } finally {
      setLoadingHouses(false);
    }
  }

  async function loadSchedules() {
    try {
      const [schedRes, hoursRes] = await Promise.all([
        fetch('/api/schedules'),
        fetch('/api/settings/patrol-hours'),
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
    } finally {
      setLoadingSchedules(false);
    }
  }

  async function loadUsers() {
    const res = await fetch('/api/users');
    if (res.ok) {
      const data = await res.json();
      setAllUsers(data.users ?? []);
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || 'Gagal memuat daftar akun pengguna.');
    }
  }

  async function loadTopups(status = topupStatusFilter) {
    const qs = status === 'ALL' ? '' : `?status=${status}`;
    const res = await fetch(`/api/topup${qs}`);
    if (res.ok) {
      const data = await res.json();
      setAllTopups(data.topups ?? []);
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || 'Gagal memuat daftar top-up warga.');
    }
  }

  async function loadKas(page = kasPage) {
    try {
      const [kasRes, payoutRes] = await Promise.all([
        fetch(`/api/kas/summary?view=full&page=${page}&limit=30`),
        fetch('/api/kas/payout'),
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
    } finally {
      setLoadingKas(false);
    }
  }

  async function handleSavePatrolHours(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSavingHours(true);
    try {
      const res = await fetch('/api/settings/patrol-hours', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startHour: patrolStartHour,
          endHour: patrolEndHour,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menyimpan jam operasional ronda.');
        return;
      }
      setToast(
        `Jam operasional ronda diperbarui: ${String(data.startHour).padStart(2, '0')}:00 – ${String(data.endHour).padStart(2, '0')}:00 WIB.`
      );
    } finally {
      setSavingHours(false);
    }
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

  async function handleSyncAdminTopup(id: string) {
    setSyncingTopupId(id);
    setError('');
    try {
      const res = await fetch(`/api/topup/${id}/sync`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memeriksa status top-up.');
        return;
      }
      setToast(`Status top-up diperiksa: ${data.result?.newStatus ?? 'OK'}.`);
      await Promise.all([loadTopups(), loadHouses(), loadKas()]);
    } finally {
      setSyncingTopupId(null);
    }
  }

  async function handleConfirmVoid() {
    if (!voidTarget || voidReason.trim().length < 3) return;
    setSubmittingVoid(true);
    setError('');
    try {
      const url =
        voidTarget.kind === 'expense'
          ? `/api/kas/${voidTarget.id}/void`
          : `/api/topup/${voidTarget.id}/void`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: voidReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal membatalkan transaksi.');
        return;
      }
      setToast(
        voidTarget.kind === 'expense'
          ? 'Pengeluaran dibatalkan dan saldo dikembalikan lewat catatan koreksi.'
          : 'Setoran tunai berhasil dibatalkan.'
      );
      setVoidTarget(null);
      setVoidReason('');
      await Promise.all([loadKas(), loadTopups(), loadHouses()]);
    } finally {
      setSubmittingVoid(false);
    }
  }

  async function handleSaveEditUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setSavingUser(true);
    setError('');
    try {
      const res = await fetch(`/api/users/${editingUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editUserName,
          phone: editUserPhone,
          role: editUserRole,
          houseId: editUserRole === 'WARGA' ? editUserHouseId || null : editUserHouseId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memperbarui akun.');
        return;
      }
      setToast(`Akun ${data.user.name} berhasil diperbarui.`);
      setEditingUser(null);
      await Promise.all([loadUsers(), loadHouses(), loadSchedules()]);
      router.refresh();
    } finally {
      setSavingUser(false);
    }
  }

  async function handleToggleUserActive(u: ManagedUser) {
    setError('');
    const res = await fetch(`/api/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Gagal mengubah status akun.');
      return;
    }
    setToast(
      u.isActive
        ? `Akun ${u.name} dinonaktifkan.`
        : `Akun ${u.name} diaktifkan kembali.`
    );
    await loadUsers();
  }

  async function handleToggleLedgerPublic(id: string, isPublic: boolean) {
    setError('');
    const res = await fetch(`/api/kas/${id}/visibility`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPublic }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || 'Gagal mengubah visibilitas catatan kas.');
      return;
    }
    await loadKas(kasPage);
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

  async function handleLogout() {
    await unsubscribeCurrentDevicePush();
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  async function handleAddHouse(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/houses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ houseNumber, ownerName, phone }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Gagal menambah rumah.');
      return;
    }
    setToast(`Rumah ${data.house.houseNumber} berhasil ditambahkan.`);
    setHouseNumber('');
    setOwnerName('');
    setPhone('');
    await loadHouses();
    await loadSchedules();
    await loadUsers();
  }

  async function handleCashTopup(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedHouseId) return;
    setError('');
    const idempotencyKey =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : undefined;
    const res = await fetch('/api/topup/cash', {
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
  }

  function toggleScheduleUser(id: string) {
    setScheduleUserIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function submitAddSchedule() {
    setError('');
    setAddingSchedule(true);
    try {
      const res = await fetch('/api/schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dayOfWeek: scheduleDay,
          userIds: scheduleUserIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menambah jadwal.');
        return;
      }
      setToast(
        `${data.addedCount ?? scheduleUserIds.length} petugas berhasil ditambahkan ke hari ${DAY_NAMES_ID[scheduleDay]}.`
      );
      setScheduleUserIds([]);
      setConfirmAddScheduleOpen(false);
      await loadSchedules();
      router.refresh();
    } finally {
      setAddingSchedule(false);
    }
  }

  async function handleAddSchedule(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (scheduleUserIds.length === 0) {
      setError('Centang minimal satu warga / petugas untuk dijadwalkan.');
      return;
    }
    const dayHasExistingSchedule = schedules.some(
      (s) => s.dayOfWeek === scheduleDay
    );
    if (dayHasExistingSchedule) {
      setConfirmAddScheduleOpen(true);
      return;
    }
    await submitAddSchedule();
  }

  async function confirmDeleteSchedule() {
    if (!deleteScheduleTarget) return;
    setError('');
    setDeletingScheduleId(deleteScheduleTarget.id);
    try {
      const res = await fetch(`/api/schedules?id=${deleteScheduleTarget.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setToast(
          `${deleteScheduleTarget.userName} dihapus dari jadwal hari ${deleteScheduleTarget.dayName}.`
        );
        setDeleteScheduleTarget(null);
        await loadSchedules();
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Gagal menghapus jadwal ronda.');
      }
    } finally {
      setDeletingScheduleId(null);
    }
  }

  async function handlePayoutPg(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/kas/payout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: payoutAmount,
        bankName: payoutBankName,
        accountNumber: payoutAccountNumber,
        accountHolder: payoutAccountHolder,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Pengajuan payout gagal.');
      return;
    }
    setToast(
      `Pengajuan payout Rp ${Number(payoutAmount).toLocaleString('id-ID')} (status REQUESTED) berhasil dibuat.`
    );
    setPayoutAmount('');
    await loadKas();
  }

  async function handleTransitionPayout(
    id: string,
    status: 'PROCESSING' | 'SETTLED' | 'FAILED',
    opts?: { proof?: File | null; failureReason?: string }
  ) {
    setError('');
    setUpdatingPayout(true);
    try {
      let res: Response;
      if (status === 'SETTLED' && opts?.proof) {
        const fd = new FormData();
        fd.append('status', status);
        fd.append('proof', opts.proof);
        res = await fetch(`/api/kas/payout/${id}`, {
          method: 'PATCH',
          body: fd,
        });
      } else {
        res = await fetch(`/api/kas/payout/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status,
            ...(opts?.failureReason ? { failureReason: opts.failureReason } : {}),
          }),
        });
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memperbarui status payout.');
        return;
      }
      setToast(`Status payout berhasil diperbarui menjadi ${status}.`);
      setSettlingPayoutId(null);
      setSettleProofFile(null);
      setFailingPayoutId(null);
      setFailReason('');
      await loadKas();
    } finally {
      setUpdatingPayout(false);
    }
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const formData = new FormData();
    formData.append('sourceBucket', expenseSource);
    formData.append('amount', expenseAmount);
    formData.append('description', expenseDesc);
    formData.append('isPublic', String(expenseIsPublic));
    if (expenseFile) {
      formData.append('receipt', expenseFile);
    }

    setExpenseUploadStatus('uploading');
    const res = await fetch('/api/kas/expense', {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      setExpenseUploadStatus('idle');
      setError(data.error || 'Gagal mencatat pengeluaran.');
      return;
    }
    setExpenseUploadStatus('success');
    setToast(
      `Pengeluaran Rp ${Number(expenseAmount).toLocaleString('id-ID')} berhasil dicatat.`
    );
    setExpenseAmount('');
    setExpenseDesc('');
    setExpenseFile(null);
    await loadKas();
    setTimeout(() => setExpenseUploadStatus('idle'), 2200);
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newUserName,
        phone: newUserPhone,
        role: newUserRole,
        houseId: newUserRole === 'WARGA' ? newUserHouseId : null,
        pin: newUserPin,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Gagal membuat akun baru.');
      return;
    }
    setToast(`Akun ${data.user.name} (${data.user.role}) berhasil dibuat.`);
    setNewUserName('');
    setNewUserPhone('');
    setNewUserPin('123456');
    await loadHouses();
    await loadSchedules();
    await loadUsers();
  }

  async function confirmResetUserPin() {
    if (!resetPinTarget) return;
    setError('');
    setResettingPin(true);
    try {
      const res = await fetch(`/api/users/${resetPinTarget.id}/reset-pin`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal mereset PIN.');
        return;
      }
      setToast(
        `PIN ${resetPinTarget.name} berhasil direset ke ${data.resetPin}.`
      );
      setResetPinTarget(null);
    } finally {
      setResettingPin(false);
    }
  }

  const navItems: {
    key: TabKey;
    label: string;
    title: string;
    icon: typeof Home;
    desktopOnly?: boolean;
    onSelect?: () => void;
  }[] = [
    {
      key: 'houses',
      label: 'Beranda',
      title: 'Beranda & Daftar Rumah',
      icon: Home,
      onSelect: () => {
        setSelectedHouseId(null);
        void loadHouses();
        void loadKas();
      },
    },
    {
      key: 'accounts',
      label: 'Akun',
      title: 'Manajemen Akun & PIN',
      icon: Users,
    },
    {
      key: 'schedules',
      label: 'Jadwal',
      title: 'Jadwal Ronda Mingguan',
      icon: CalendarDays,
      onSelect: () => loadSchedules(),
    },
    {
      key: 'print',
      label: 'Cetak QR',
      title: 'Cetak Stiker QR Rumah',
      icon: Printer,
    },
    {
      key: 'kas',
      label: 'Buku Kas',
      title: 'Buku Kas & Pengeluaran',
      icon: BookOpen,
      onSelect: () => loadKas(),
    },
    {
      key: 'settings',
      label: 'Pengaturan',
      title: 'Pengaturan Notifikasi & PIN',
      icon: Settings,
      desktopOnly: true,
    },
  ];

  const activeNav = navItems.find((item) => item.key === tab) ?? navItems[0];

  return (
    <div className="min-h-screen w-full bg-slate-50 print:bg-white">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-20 md:flex md:w-64 md:flex-col md:border-r md:border-slate-200 md:bg-white print:hidden">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <img
            src="/logo-mark.svg"
            alt="Logo KasWarga"
            className="h-9 w-9 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-950">
              KasWarga
            </p>
            <p className="truncate text-[11px] font-medium text-slate-500">
              Dashboard Bendahara
            </p>
          </div>
        </div>

        <nav
          aria-label="Sidebar Bendahara"
          className="flex-1 space-y-1 p-3"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  item.onSelect?.();
                }}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="mb-3 rounded-xl bg-slate-50 px-3 py-2.5">
            <p className="truncate text-xs font-bold text-slate-950">
              {userName}
            </p>
            <p className="text-[11px] text-slate-500">Bendahara RT</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Keluar dari akun"
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <div className="mx-auto min-h-screen w-full max-w-md pb-24 md:max-w-none md:pl-64 md:pb-8 print:max-w-none print:pl-0 print:pb-0">
        {/* Mobile Header */}
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden print:hidden">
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
              <p className="text-xs text-slate-600">
                Bendahara • {userName}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            aria-label="Keluar dari akun"
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </header>

        {/* Desktop Header */}
        <header className="hidden md:sticky md:top-0 md:z-10 md:flex md:items-center md:justify-between md:gap-4 md:border-b md:border-slate-200 md:bg-white/95 md:px-8 md:py-4 md:backdrop-blur lg:px-10 print:hidden">
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-slate-950">
              {activeNav.title}
            </h1>
            <p className="text-xs text-slate-500">
              Panel Administrasi Bendahara • {userName}
            </p>
          </div>
          {(canPatrolToday || hasHouse) && (
            <div className="flex shrink-0 items-center gap-2.5">
              {canPatrolToday && (
                <div className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                  <span>Anda terjadwal ronda hari ini</span>
                  {isProduction && hasHouse && (
                    <Link
                      href="/warga"
                      className="ml-1 rounded-md bg-amber-900 px-2 py-0.5 text-[11px] font-bold text-amber-50 hover:bg-amber-800"
                    >
                      Mode Rumah
                    </Link>
                  )}
                </div>
              )}
              {hasHouse && (
                <Link
                  href="/warga"
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-900 transition-colors hover:bg-slate-100"
                >
                  <Home className="h-3.5 w-3.5 text-slate-700" />
                  <span>Saldo Rumah Saya</span>
                </Link>
              )}
            </div>
          )}
        </header>

        <main className="space-y-4 p-4 md:mx-auto md:max-w-7xl md:px-8 md:py-6 lg:px-10 lg:py-8 print:max-w-none print:p-0">
        {(canPatrolToday || hasHouse) && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:hidden print:hidden">
            {canPatrolToday && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-2xs">
                <div className="flex items-center gap-2 text-amber-800">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <p className="text-xs font-bold uppercase tracking-wide">
                    Pengingat Ronda
                  </p>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-amber-950">
                  Anda terjadwal ronda hari ini.
                </p>
                {isProduction && hasHouse && (
                  <Link
                    href="/warga"
                    className="mt-2.5 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-amber-900 px-3.5 py-1.5 text-xs font-bold text-amber-50 transition-colors hover:bg-amber-800"
                  >
                    <Home className="h-3.5 w-3.5" />
                    <span>Buka Mode Rumah</span>
                  </Link>
                )}
              </div>
            )}
            {hasHouse && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <Wallet className="h-4 w-4 shrink-0" />
                  <p className="text-xs font-bold uppercase tracking-wide">
                    Akun Rumah Pribadi
                  </p>
                </div>
                <Link
                  href="/warga"
                  className="mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-100"
                >
                  <Home className="h-4 w-4" />
                  <span>Buka Saldo Rumah Saya</span>
                </Link>
              </div>
            )}
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-900 print:hidden"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {/* TAB 1: Data Rumah & Detail Rumah */}
        {tab === 'houses' && (() => {
          const selectedHouse = selectedHouseId
            ? houses.find((h) => h.id === selectedHouseId) ?? null
            : null;

          if (selectedHouse) {
            return (
              <div className="space-y-4 md:space-y-6">
                <button
                  type="button"
                  onClick={() => setSelectedHouseId(null)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Kembali ke Daftar Rumah</span>
                </button>

                {/* Info Detail Rumah */}
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 md:p-6">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Detail Rumah
                    </p>
                    <h2 className="mt-0.5 text-lg font-bold text-slate-950 md:text-xl">
                      {selectedHouse.houseNumber} — {selectedHouse.ownerName}
                    </h2>
                    <div className="mt-1.5 flex flex-col gap-0.5 md:flex-row md:items-center md:gap-4">
                      <p className="text-xs text-slate-600 tabular-nums md:text-sm">
                        Saldo Aktif:{' '}
                        <strong className="text-slate-950">
                          Rp {selectedHouse.activeBalance.toLocaleString('id-ID')}
                        </strong>
                      </p>
                      <p className="text-xs text-slate-600 tabular-nums md:text-sm">
                        Tarif Jimpitan: Rp{' '}
                        {selectedHouse.dailyRate.toLocaleString('id-ID')}/malam
                      </p>
                    </div>
                    <p className="mt-1.5 font-mono text-[10px] text-slate-400 md:text-xs">
                      {selectedHouse.qrToken}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-white p-1.5 md:p-2">
                    <div className="md:hidden">
                      <QRCodeSVG value={selectedHouse.qrToken} size={72} />
                    </div>
                    <div className="hidden md:block">
                      <QRCodeSVG value={selectedHouse.qrToken} size={88} />
                    </div>
                  </div>
                </div>

                <div className="space-y-4 md:grid md:grid-cols-12 md:items-start md:gap-6 md:space-y-0">
                  <div className="space-y-4 md:col-span-7 md:space-y-6">
                    {/* Kelola Rumah: Edit Data, Arsipkan, Buat Ulang QR */}
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 md:p-5">
                      <h3 className="text-sm font-bold text-slate-950">
                        Kelola Data Rumah &amp; Kode QR
                      </h3>
                      <form onSubmit={handleUpdateHouse} className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-2 md:gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700">
                              No. Rumah
                            </label>
                            <input
                              type="text"
                              value={editHouseNumber}
                              onChange={(e) => setEditHouseNumber(e.target.value)}
                              className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                              required
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-700">
                              Tarif / Malam (Rp)
                            </label>
                            <input
                              type="text"
                              value={`Rp ${Number(editDailyRate || 0).toLocaleString('id-ID')}`}
                              disabled
                              readOnly
                              className="mt-1 min-h-[40px] w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-sm font-medium text-slate-600 tabular-nums"
                            />
                            <p className="mt-0.5 text-[10px] text-slate-500">
                              Diatur sendiri oleh warga
                            </p>
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700">
                            Nama Pemilik / Kepala Keluarga
                          </label>
                          <input
                            type="text"
                            value={editOwnerName}
                            onChange={(e) => setEditOwnerName(e.target.value)}
                            className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                            required
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={savingHouse}
                          className="min-h-[40px] w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                        >
                          {savingHouse ? 'Menyimpan...' : 'Simpan Perubahan Rumah'}
                        </button>
                      </form>
                      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-2.5">
                        <button
                          type="button"
                          onClick={() => handleRegenerateQr(selectedHouse)}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Buat Ulang Kode QR</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleHouseActive(selectedHouse)}
                          className={`inline-flex min-h-[38px] items-center rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                            selectedHouse.isActive === false
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {selectedHouse.isActive === false
                            ? 'Aktifkan Kembali Rumah'
                            : 'Arsipkan Rumah (Pindah)'}
                        </button>
                      </div>
                    </div>

                    {/* Akun Warga Terhubung & Reset PIN */}
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 md:p-5">
                      <h3 className="text-sm font-bold text-slate-950">
                        Akun Warga Terhubung ({selectedHouse.users.length})
                      </h3>
                      {selectedHouse.users.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Belum ada akun warga terhubung ke rumah ini. Buat akun di
                          tab <strong>Akun</strong>.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {selectedHouse.users.map((u) => (
                            <div
                              key={u.id}
                              className="flex items-center justify-between py-2.5 text-sm"
                            >
                              <div>
                                <p className="font-bold text-slate-950">{u.name}</p>
                                <p className="text-xs text-slate-600">
                                  {u.phone} • {u.role}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setResetPinTarget({ id: u.id, name: u.name })
                                }
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Reset PIN</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Terima Setoran Tunai Warga untuk Rumah ini */}
                  <div className="md:col-span-5">
                    <form
                      onSubmit={handleCashTopup}
                      className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 md:p-5"
                    >
                      <div className="flex items-center gap-2">
                        <Banknote className="h-4 w-4 text-slate-700" />
                        <h3 className="text-sm font-bold text-slate-950">
                          Terima Setoran Tunai ({selectedHouse.houseNumber})
                        </h3>
                      </div>
                      <p className="text-xs text-slate-600">
                        Uang tunai dicatat ke dompet warga dan langsung siap
                        dipindai petugas ronda malam ini.
                      </p>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">
                          Nominal Setoran
                        </label>
                        <CurrencyInput
                          value={cashAmount}
                          onChange={setCashAmount}
                          placeholder="5.000"
                          className="mt-1"
                          required
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={!cashAmount || Number(cashAmount) < 500}
                        className="min-h-[48px] w-full rounded-lg bg-slate-900 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Aktifkan Saldo Tunai
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            );
          }

          const filteredHouses = houses.filter((h) => {
            if (houseStatusFilter === 'ACTIVE' && h.isActive === false) {
              return false;
            }
            if (houseStatusFilter === 'ARCHIVED' && h.isActive !== false) {
              return false;
            }
            const q = houseSearch.trim().toLowerCase();
            if (!q) return true;
            return (
              h.houseNumber.toLowerCase().includes(q) ||
              h.ownerName.toLowerCase().includes(q)
            );
          });

          return (
            <div className="space-y-4 md:space-y-6">
              {loadingKas ? (
                <div className="rounded-xl bg-slate-900 p-4 text-white md:flex md:items-center md:justify-between md:px-6 md:py-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-4">
                      <Skeleton className="h-3.5 w-48 bg-slate-700" />
                      <Skeleton className="h-6 w-20 rounded-full bg-slate-700 md:hidden" />
                    </div>
                    <Skeleton className="h-7 w-32 bg-slate-700 md:hidden" />
                    <Skeleton className="h-3 w-56 bg-slate-800" />
                  </div>
                  <div className="hidden md:flex md:items-center md:gap-4">
                    <div className="space-y-2 text-right">
                      <Skeleton className="ml-auto h-8 w-36 bg-slate-700" />
                      <Skeleton className="ml-auto h-3 w-40 bg-slate-800" />
                    </div>
                    <Skeleton className="h-9 w-9 rounded-lg bg-slate-800" />
                  </div>
                </div>
              ) : (
                kasSummary?.tonightPatrol && (
                  <TonightPatrolCard data={kasSummary.tonightPatrol} wide />
                )
              )}

              <div className="space-y-2 md:space-y-3">
                <div className="flex items-center justify-between md:hidden">
                  <h2 className="text-sm font-bold text-slate-950">
                    Daftar Rumah ({loadingHouses ? '...' : houses.length})
                  </h2>
                </div>
                {loadingHouses ? (
                  <div className="space-y-2">
                    {[0, 1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5"
                      >
                        <div className="space-y-2">
                          <Skeleton className="h-4 w-44" />
                          <Skeleton className="h-3 w-56" />
                        </div>
                        <Skeleton className="h-12 w-12 rounded-lg" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    {/* Mobile House List */}
                    <div className="space-y-2 md:hidden">
                      {houses.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            setError('');
                            setEditHouseNumber(h.houseNumber);
                            setEditOwnerName(h.ownerName);
                            setEditDailyRate(String(h.dailyRate));
                            setSelectedHouseId(h.id);
                          }}
                          className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left text-sm transition-colors hover:border-slate-400 hover:bg-slate-50"
                        >
                          <div>
                            <p className="font-bold text-slate-950">
                              {h.houseNumber} — {h.ownerName}
                              {h.isActive === false && (
                                <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                  Arsip
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                              Saldo:{' '}
                              <strong className="text-slate-900">
                                Rp {h.activeBalance.toLocaleString('id-ID')}
                              </strong>{' '}
                              • Tarif: Rp {h.dailyRate.toLocaleString('id-ID')}/malam
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="rounded-lg border border-slate-100 bg-white p-1">
                              <QRCodeSVG value={h.qrToken} size={44} />
                            </div>
                            <ChevronRight className="h-4 w-4 text-slate-400" />
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* Desktop House Table */}
                    <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
                        <h2 className="text-sm font-bold text-slate-950">
                          Daftar Rumah ({filteredHouses.length}
                          {filteredHouses.length !== houses.length
                            ? ` dari ${houses.length}`
                            : ''}
                          )
                        </h2>
                        <div className="flex items-center gap-2">
                          <div className="relative">
                            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                              type="text"
                              placeholder="Cari rumah / pemilik..."
                              value={houseSearch}
                              onChange={(e) => setHouseSearch(e.target.value)}
                              className="h-8 w-48 rounded-lg border border-slate-300 pl-8 pr-2.5 text-xs"
                            />
                          </div>
                          <select
                            value={houseStatusFilter}
                            onChange={(e) =>
                              setHouseStatusFilter(
                                e.target.value as 'ALL' | 'ACTIVE' | 'ARCHIVED'
                              )
                            }
                            className="h-8 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-700"
                          >
                            <option value="ALL">Semua Status</option>
                            <option value="ACTIVE">Aktif</option>
                            <option value="ARCHIVED">Arsip</option>
                          </select>
                        </div>
                      </div>
                      {filteredHouses.length === 0 ? (
                        <p className="p-6 text-center text-xs text-slate-500">
                          Tidak ada rumah yang cocok dengan filter pencarian.
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                <th className="py-2.5 pl-5 pr-3">No. Rumah</th>
                                <th className="px-3 py-2.5">Kepala Keluarga</th>
                                <th className="px-3 py-2.5 text-right">Saldo Aktif</th>
                                <th className="px-3 py-2.5 text-right">Tarif/Malam</th>
                                <th className="px-3 py-2.5">Status</th>
                                <th className="py-2.5 pl-3 pr-5 text-right">QR &amp; Kelola</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {filteredHouses.map((h) => (
                                <tr
                                  key={h.id}
                                  onClick={() => {
                                    setError('');
                                    setEditHouseNumber(h.houseNumber);
                                    setEditOwnerName(h.ownerName);
                                    setEditDailyRate(String(h.dailyRate));
                                    setSelectedHouseId(h.id);
                                  }}
                                  className="cursor-pointer transition-colors hover:bg-slate-50"
                                >
                                  <td className="whitespace-nowrap py-3 pl-5 pr-3 font-bold text-slate-950">
                                    {h.houseNumber}
                                  </td>
                                  <td className="px-3 py-3 font-medium text-slate-800">
                                    {h.ownerName}
                                  </td>
                                  <td className="whitespace-nowrap px-3 py-3 text-right font-bold text-slate-900 tabular-nums">
                                    Rp {h.activeBalance.toLocaleString('id-ID')}
                                  </td>
                                  <td className="whitespace-nowrap px-3 py-3 text-right text-slate-600 tabular-nums">
                                    Rp {h.dailyRate.toLocaleString('id-ID')}
                                  </td>
                                  <td className="whitespace-nowrap px-3 py-3">
                                    {h.isActive === false ? (
                                      <span className="inline-flex rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                                        Arsip
                                      </span>
                                    ) : (
                                      <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                        Aktif
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 pl-3 pr-5">
                                    <div className="flex items-center justify-end gap-2.5">
                                      <div className="rounded border border-slate-100 bg-white p-0.5">
                                        <QRCodeSVG value={h.qrToken} size={32} />
                                      </div>
                                      <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                                        <span>Detail</span>
                                        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                                      </span>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })()}

        {/* TAB 3: Jadwal Ronda */}
        {tab === 'schedules' && (
          <div className="space-y-4 md:grid md:grid-cols-12 md:items-start md:gap-6 md:space-y-0">
            <div className="space-y-4 md:col-span-5 lg:sticky lg:top-24 lg:col-span-4">
            <form
              onSubmit={handleSavePatrolHours}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-950">
                  Jam Operasional Ronda (WIB)
                </h2>
                <div className="group relative shrink-0">
                  <button
                    type="button"
                    aria-label="Keterangan Jam Operasional Ronda"
                    onClick={() => setShowPatrolHoursInfo((v) => !v)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    <Info className="h-4 w-4" />
                  </button>
                  <div
                    className={`absolute right-0 top-8 z-20 w-64 rounded-lg border border-slate-200 bg-slate-900 p-2.5 text-[11px] leading-relaxed text-white shadow-lg ${
                      showPatrolHoursInfo ? 'block' : 'hidden group-hover:block'
                    }`}
                  >
                    Scan QR rumah hanya diizinkan di rentang jam ini. Disimpan
                    per jam bulat (menit otomatis diset ke :00).
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="patrol-start-time"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Jam Mulai (WIB)
                  </label>
                  <input
                    id="patrol-start-time"
                    type="time"
                    step={3600}
                    value={`${String(patrolStartHour).padStart(2, '0')}:00`}
                    onChange={(e) => {
                      const h = Number.parseInt(
                        e.target.value.split(':')[0] ?? '',
                        10
                      );
                      if (!Number.isNaN(h) && h >= 0 && h <= 23) {
                        setPatrolStartHour(h);
                      }
                    }}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="patrol-end-time"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Jam Selesai (WIB)
                  </label>
                  <input
                    id="patrol-end-time"
                    type="time"
                    step={3600}
                    value={`${String(patrolEndHour).padStart(2, '0')}:00`}
                    onChange={(e) => {
                      const h = Number.parseInt(
                        e.target.value.split(':')[0] ?? '',
                        10
                      );
                      if (!Number.isNaN(h) && h >= 0 && h <= 23) {
                        setPatrolEndHour(h);
                      }
                    }}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm tabular-nums"
                    required
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingHours}
                className="min-h-[40px] w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {savingHours ? 'Menyimpan...' : 'Simpan Jam Ronda'}
              </button>
            </form>

            <form
              onSubmit={handleAddSchedule}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-950">
                  Atur Jadwal Ronda Mingguan
                </h2>
                <div className="group relative shrink-0">
                  <button
                    type="button"
                    aria-label="Keterangan Jadwal Ronda Mingguan"
                    onClick={() => setShowScheduleInfo((v) => !v)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    <Info className="h-4 w-4" />
                  </button>
                  <div
                    className={`absolute right-0 top-8 z-20 w-64 rounded-lg border border-slate-200 bg-slate-900 p-2.5 text-[11px] leading-relaxed text-white shadow-lg ${
                      showScheduleInfo ? 'block' : 'hidden group-hover:block'
                    }`}
                  >
                    Akses Mode Ronda terbuka otomatis setiap minggu pada hari
                    piket warga (hingga pukul{' '}
                    {String(patrolEndHour).padStart(2, '0')}:00 WIB dini hari
                    berikutnya).
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Hari Ronda
                </label>
                <select
                  value={scheduleDay}
                  onChange={(e) => setScheduleDay(Number(e.target.value))}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                    <option key={d} value={d}>
                      {DAY_NAMES_ID[d]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Pilih Warga / Petugas Piket ({scheduleUserIds.length} dipilih)
                </label>
                {patrolUsers.length === 0 ? (
                  <p className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    Belum ada akun warga terdaftar. Buat akun terlebih dahulu di
                    tab <strong>Akun</strong> atau isi Nomor HP saat menambah
                    rumah.
                  </p>
                ) : (
                  <div className="mt-1.5 max-h-52 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2">
                    {patrolUsers.map((u) => {
                      const alreadyScheduled = schedules.some(
                        (s) => s.userId === u.id
                      );
                      const checked = scheduleUserIds.includes(u.id);
                      return (
                        <label
                          key={u.id}
                          className={`flex min-h-[40px] items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                            alreadyScheduled
                              ? 'cursor-not-allowed border-emerald-200 bg-emerald-50/70 text-emerald-900 opacity-60'
                              : checked
                                ? 'cursor-pointer border-slate-900 bg-slate-50 text-slate-950'
                                : 'cursor-pointer border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              disabled={alreadyScheduled}
                              checked={alreadyScheduled || checked}
                              onChange={() => toggleScheduleUser(u.id)}
                              className="h-4 w-4 rounded border-slate-300 disabled:cursor-not-allowed"
                            />
                            <span className="font-semibold">
                              {u.name}{' '}
                              {u.house
                                ? `(${u.house.houseNumber})`
                                : `(${u.role})`}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
              <button
                type="submit"
                disabled={scheduleUserIds.length === 0 || addingSchedule}
                className="min-h-[44px] w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {addingSchedule
                  ? 'Menambahkan...'
                  : `Tambahkan ke Jadwal (${scheduleUserIds.length})`}
              </button>
            </form>
            </div>

            <div className="space-y-3 md:col-span-7 lg:col-span-8">
              <h2 className="text-sm font-bold text-slate-950">
                Jadwal Mingguan ({loadingSchedules ? '...' : `${schedules.length} penugasan`})
              </h2>
              {loadingSchedules ? (
                <div className="space-y-3 md:grid md:grid-cols-[repeat(auto-fit,minmax(300px,1fr))] md:gap-4 md:space-y-0">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 md:p-5"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-5 w-16 rounded-full" />
                      </div>
                      <div className="flex items-center justify-between py-1">
                        <div className="space-y-1.5">
                          <Skeleton className="h-3.5 w-32" />
                          <Skeleton className="h-3 w-20" />
                        </div>
                        <Skeleton className="h-8 w-16 rounded-lg" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <div className="space-y-3 md:grid md:grid-cols-[repeat(auto-fit,minmax(300px,1fr))] md:items-start md:gap-4 md:space-y-0">
                    {[1, 2, 3, 4, 5, 6, 0].map((day) => {
                      const daySchedules = schedules.filter(
                        (s) => s.dayOfWeek === day
                      );
                      if (daySchedules.length === 0) return null;
                      return (
                        <div
                          key={day}
                          className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 md:space-y-3 md:p-5"
                        >
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2 md:pb-2.5">
                            <p className="text-sm font-bold text-slate-950 md:text-base">
                              {DAY_NAMES_ID[day]}
                            </p>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                              {daySchedules.length} petugas
                            </span>
                          </div>
                          <div className="divide-y divide-slate-100">
                            {daySchedules.map((s) => (
                              <div
                                key={s.id}
                                className="flex items-center justify-between gap-3 py-2 text-xs md:py-2.5 md:text-sm"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-semibold text-slate-900 md:whitespace-normal md:overflow-visible md:text-clip">
                                    {s.user.name}
                                  </p>
                                  <p className="truncate text-slate-500 md:text-xs md:whitespace-normal md:overflow-visible md:text-clip">
                                    {s.user.house
                                      ? `Rumah ${s.user.house.houseNumber}`
                                      : s.user.role}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={deletingScheduleId === s.id}
                                  onClick={() =>
                                    setDeleteScheduleTarget({
                                      id: s.id,
                                      userName: s.user.name,
                                      dayName: DAY_NAMES_ID[day],
                                    })
                                  }
                                  aria-label={`Hapus jadwal ${s.user.name}`}
                                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>
                                    {deletingScheduleId === s.id
                                      ? 'Menghapus...'
                                      : 'Hapus'}
                                  </span>
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {schedules.length === 0 && (
                    <p className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
                      Belum ada jadwal ronda terdaftar.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: Cetak Stiker QR */}
        {tab === 'print' && (
          <div className="space-y-4 print:space-y-0">
            <div className="space-y-2 md:flex md:items-center md:justify-between md:gap-4 md:space-y-0 md:rounded-xl md:border md:border-slate-200 md:bg-white md:px-5 md:py-4 print:hidden">
              <div className="hidden md:block">
                <h2 className="text-sm font-bold text-slate-950">
                  Cetak Stiker QR Rumah ({houses.length} stiker)
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Format otomatis: <strong>A4 Lanskap</strong> (2 stiker ukuran{' '}
                  <strong>A5</strong> berjejer per halaman PDF).
                </p>
              </div>
              <button
                onClick={() => window.print()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 md:min-h-[42px] md:w-auto md:px-5 md:py-2"
              >
                <Printer className="h-4 w-4" />
                <span>Simpan PDF / Cetak Semua Stiker QR</span>
              </button>
              <p className="text-center text-[11px] text-slate-600 md:hidden">
                Format otomatis: <strong>A4 Lanskap</strong> (2 stiker ukuran{' '}
                <strong>A5</strong> berjejer per halaman PDF).
              </p>
            </div>

            {loadingHouses ? (
              <div className="grid gap-4 md:grid-cols-2">
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className="flex flex-col items-center space-y-3 rounded-xl border border-slate-200 bg-white p-6"
                  >
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-44 w-44 rounded-xl" />
                    <Skeleton className="h-3.5 w-40" />
                  </div>
                ))}
              </div>
            ) : (
              Array.from(
                { length: Math.ceil(houses.length / 2) },
                (_, pageIdx) => {
                  const pair = houses.slice(pageIdx * 2, pageIdx * 2 + 2);
                  return (
                    <div
                      key={pageIdx}
                      className="space-y-4 md:grid md:grid-cols-2 md:gap-4 md:space-y-0 print:grid print:h-[192mm] print:grid-cols-2 print:gap-5 print:space-y-0 print:break-after-page last:print:break-after-auto"
                    >
                      {pair.map((h) => (
                        <QrStickerCard
                          key={h.id}
                          houseNumber={h.houseNumber}
                          ownerName={h.ownerName}
                          qrToken={h.qrToken}
                          startHour={patrolStartHour}
                          endHour={patrolEndHour}
                          isActive={h.isActive}
                        />
                      ))}
                    </div>
                  );
                }
              )
            )}
          </div>
        )}

        {/* TAB 5: Buku Kas, Payout PG & Pengeluaran */}
        {tab === 'kas' && (
          <div className="space-y-4 md:grid md:grid-cols-12 md:items-start md:gap-6 md:space-y-0">
            <div className="md:col-span-7 lg:col-span-8">
              {loadingKas ? (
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
              ) : (
                kasSummary && (
                  <div className="space-y-3">
                    <KasTransparencyCard
                      summary={kasSummary}
                      entries={kasEntries}
                      onTogglePublic={handleToggleLedgerPublic}
                      onVoidExpense={(id, desc) => {
                        setVoidTarget({
                          kind: 'expense',
                          id,
                          label: desc,
                        });
                        setVoidReason('');
                      }}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={kasPage <= 1}
                          onClick={() => loadKas(kasPage - 1)}
                          className="rounded-lg border border-slate-300 px-3 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        >
                          Sebelumnya
                        </button>
                        <span className="text-slate-600 tabular-nums">
                          Hal. {kasPage} / {kasTotalPages}
                        </span>
                        <button
                          type="button"
                          disabled={kasPage >= kasTotalPages}
                          onClick={() => loadKas(kasPage + 1)}
                          className="rounded-lg border border-slate-300 px-3 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                        >
                          Berikutnya
                        </button>
                      </div>
                      <a
                        href="/api/kas/summary?format=csv"
                        className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
                      >
                        Unduh CSV
                      </a>
                    </div>

                    {/* Pantauan & Koreksi Top-Up Warga */}
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-950">
                          Semua Transaksi Top-Up Warga ({allTopups.length})
                        </h3>
                        <select
                          value={topupStatusFilter}
                          onChange={(e) => {
                            const val = e.target.value as
                              | 'ALL'
                              | 'PENDING'
                              | 'PAID'
                              | 'EXPIRED';
                            setTopupStatusFilter(val);
                            loadTopups(val);
                          }}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700"
                        >
                          <option value="ALL">Semua Status</option>
                          <option value="PENDING">PENDING</option>
                          <option value="PAID">PAID</option>
                          <option value="EXPIRED">EXPIRED</option>
                        </select>
                      </div>
                      {allTopups.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Belum ada transaksi top-up pada filter ini.
                        </p>
                      ) : (
                        <>
                          {/* Mobile Top-Up List */}
                          <div className="divide-y divide-slate-100 md:hidden">
                            {allTopups.slice(0, 25).map((t) => (
                              <div
                                key={t.id}
                                className="space-y-1.5 py-2.5 text-xs"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="font-semibold text-slate-900">
                                      {t.houseNumber} — {t.ownerName}
                                    </p>
                                    <p className="text-slate-500">
                                      {t.channel === 'QRIS_PG' ? 'QRIS' : 'Tunai'}{' '}
                                      •{' '}
                                      <span
                                        className={`font-semibold ${
                                          t.voidedAt
                                            ? 'text-red-700'
                                            : t.status === 'PAID'
                                              ? 'text-emerald-700'
                                              : t.status === 'PENDING'
                                                ? 'text-amber-700'
                                                : 'text-slate-500'
                                        }`}
                                      >
                                        {t.voidedAt ? 'DIBATALKAN' : t.status}
                                      </span>{' '}
                                      •{' '}
                                      {formatWibDateTime(t.createdAt)} WIB
                                    </p>
                                    {t.voidReason && (
                                      <p className="text-[11px] text-red-600">
                                        Alasan: {t.voidReason}
                                      </p>
                                    )}
                                  </div>
                                  <span className="shrink-0 font-bold text-slate-900 tabular-nums">
                                    Rp {t.amount.toLocaleString('id-ID')}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {t.channel === 'QRIS_PG' &&
                                    t.status === 'PENDING' && (
                                      <button
                                        type="button"
                                        disabled={syncingTopupId === t.id}
                                        onClick={() => handleSyncAdminTopup(t.id)}
                                        className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                      >
                                        {syncingTopupId === t.id
                                          ? 'Memeriksa...'
                                          : 'Cek Status'}
                                      </button>
                                    )}
                                  {t.channel === 'CASH_BENDAHARA' &&
                                    t.status === 'PAID' &&
                                    !t.voidedAt && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setVoidTarget({
                                            kind: 'cash_topup',
                                            id: t.id,
                                            label: `Setoran tunai ${t.houseNumber} Rp ${t.amount.toLocaleString('id-ID')}`,
                                          });
                                          setVoidReason('');
                                        }}
                                        className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                                      >
                                        Batalkan Setoran
                                      </button>
                                    )}
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Desktop Top-Up Table */}
                          <div className="hidden overflow-x-auto md:block">
                            <table className="w-full border-collapse text-left text-xs">
                              <thead>
                                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                  <th className="py-2.5 pr-3">Waktu (WIB)</th>
                                  <th className="px-3 py-2.5">Rumah / Pemilik</th>
                                  <th className="px-3 py-2.5">Kanal</th>
                                  <th className="px-3 py-2.5">Status</th>
                                  <th className="px-3 py-2.5 text-right">Nominal</th>
                                  <th className="py-2.5 pl-3 text-right">Aksi</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {allTopups.slice(0, 25).map((t) => (
                                  <tr key={t.id} className="align-top hover:bg-slate-50/80">
                                    <td className="whitespace-nowrap py-2.5 pr-3 text-slate-500 tabular-nums">
                                      {formatWibDateTime(t.createdAt)}
                                    </td>
                                    <td className="px-3 py-2.5">
                                      <p className="font-semibold text-slate-900">
                                        {t.houseNumber} — {t.ownerName}
                                      </p>
                                      {t.voidReason && (
                                        <p className="text-[11px] text-red-600">
                                          Alasan: {t.voidReason}
                                        </p>
                                      )}
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                                      {t.channel === 'QRIS_PG' ? 'QRIS' : 'Tunai'}
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-2.5">
                                      <span
                                        className={`font-semibold ${
                                          t.voidedAt
                                            ? 'text-red-700'
                                            : t.status === 'PAID'
                                              ? 'text-emerald-700'
                                              : t.status === 'PENDING'
                                                ? 'text-amber-700'
                                                : 'text-slate-500'
                                        }`}
                                      >
                                        {t.voidedAt ? 'DIBATALKAN' : t.status}
                                      </span>
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-bold text-slate-900 tabular-nums">
                                      Rp {t.amount.toLocaleString('id-ID')}
                                    </td>
                                    <td className="whitespace-nowrap py-2.5 pl-3 text-right">
                                      {t.channel === 'QRIS_PG' &&
                                        t.status === 'PENDING' && (
                                          <button
                                            type="button"
                                            disabled={syncingTopupId === t.id}
                                            onClick={() => handleSyncAdminTopup(t.id)}
                                            className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                          >
                                            {syncingTopupId === t.id
                                              ? 'Memeriksa...'
                                              : 'Cek Status'}
                                          </button>
                                        )}
                                      {t.channel === 'CASH_BENDAHARA' &&
                                        t.status === 'PAID' &&
                                        !t.voidedAt && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setVoidTarget({
                                                kind: 'cash_topup',
                                                id: t.id,
                                                label: `Setoran tunai ${t.houseNumber} Rp ${t.amount.toLocaleString('id-ID')}`,
                                              });
                                              setVoidReason('');
                                            }}
                                            className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                                          >
                                            Batalkan Setoran
                                          </button>
                                        )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )
              )}
            </div>

            <div className="space-y-4 md:col-span-5 lg:col-span-4">
            {/* Form Pengajuan Payout PG dengan Guardrail */}
            <form
              onSubmit={handlePayoutPg}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div>
                <h2 className="text-sm font-bold text-slate-950">
                  Pengajuan Pencairan Dana PG
                </h2>
                <p className="text-xs text-slate-600">
                  Maksimal ajukan Kas Sah di PG:{' '}
                  <strong className="text-slate-950 tabular-nums">
                    Rp{' '}
                    {(
                      kasSummary?.availableKas.withdrawableDigitalPg ??
                      kasSummary?.availableKas.digitalPg ??
                      0
                    ).toLocaleString('id-ID')}
                  </strong>
                </p>
                {((kasSummary?.totals?.pgFee ?? 0) > 0 ||
                  (kasSummary?.totals?.pendingPayoutPg ?? 0) > 0) && (
                  <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                    MDR PG: Rp{' '}
                    {(kasSummary?.totals?.pgFee ?? 0).toLocaleString('id-ID')} •
                    Tertahan: Rp{' '}
                    {(kasSummary?.totals?.pendingPayoutPg ?? 0).toLocaleString(
                      'id-ID'
                    )}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nominal Payout
                </label>
                <CurrencyInput
                  placeholder="5.000"
                  value={payoutAmount}
                  onChange={setPayoutAmount}
                  className="mt-1"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nama Bank
                  </label>
                  <input
                    type="text"
                    placeholder="BRI / BCA / BSI"
                    value={payoutBankName}
                    onChange={(e) => setPayoutBankName(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    No. Rekening
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="1234567890"
                    value={payoutAccountNumber}
                    onChange={(e) =>
                      setPayoutAccountNumber(e.target.value.replace(/\D/g, ''))
                    }
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Atas Nama Rekening RT
                </label>
                <input
                  type="text"
                  value={payoutAccountHolder}
                  onChange={(e) => setPayoutAccountHolder(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={
                  !payoutAmount ||
                  Number(payoutAmount) <= 0 ||
                  !payoutBankName.trim() ||
                  payoutAccountNumber.length < 5 ||
                  !payoutAccountHolder.trim()
                }
                className="min-h-[44px] w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Ajukan Pencairan PG
              </button>
            </form>

            {/* Daftar Status Payout PG */}
            {payouts.length > 0 && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-bold text-slate-950">
                  Riwayat Pengajuan Payout ({payouts.length})
                </h3>
                <div className="divide-y divide-slate-100">
                  {payouts.map((p) => {
                    const isOpen =
                      p.status === 'REQUESTED' || p.status === 'PROCESSING';
                    return (
                      <div key={p.id} className="space-y-2 py-2.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-slate-900">
                              {p.bankName} {p.accountNumber}
                            </p>
                            <p className="text-slate-600">
                              a.n. {p.accountHolder} •{' '}
                              <span
                                className={`font-bold ${
                                  p.status === 'SETTLED'
                                    ? 'text-emerald-700'
                                    : p.status === 'FAILED'
                                      ? 'text-red-700'
                                      : 'text-amber-700'
                                }`}
                              >
                                {p.status}
                              </span>
                            </p>
                            {p.failureReason && (
                              <p className="text-red-600">
                                Alasan: {p.failureReason}
                              </p>
                            )}
                            {p.proofUrl && (
                              <a
                                href={p.proofUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-block font-semibold text-blue-700 underline"
                              >
                                Lihat Bukti Transfer
                              </a>
                            )}
                          </div>
                          <span className="shrink-0 font-bold text-slate-900 tabular-nums">
                            Rp {p.amount.toLocaleString('id-ID')}
                          </span>
                        </div>

                        {isOpen && (
                          <div className="flex flex-wrap gap-1.5">
                            {p.status === 'REQUESTED' && (
                              <button
                                type="button"
                                disabled={updatingPayout}
                                onClick={() =>
                                  handleTransitionPayout(p.id, 'PROCESSING')
                                }
                                className="rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                              >
                                Proses
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={updatingPayout}
                              onClick={() => {
                                setSettlingPayoutId(
                                  settlingPayoutId === p.id ? null : p.id
                                );
                                setFailingPayoutId(null);
                                setSettleProofFile(null);
                              }}
                              className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              Tandai Settled
                            </button>
                            <button
                              type="button"
                              disabled={updatingPayout}
                              onClick={() => {
                                setFailingPayoutId(
                                  failingPayoutId === p.id ? null : p.id
                                );
                                setSettlingPayoutId(null);
                                setFailReason('');
                              }}
                              className="rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                            >
                              Gagal
                            </button>
                          </div>
                        )}

                        {settlingPayoutId === p.id && (
                          <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
                            <label className="block text-[11px] font-semibold text-emerald-900">
                              Unggah Bukti Transfer (opsional, maks 5 MB)
                            </label>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={(e) =>
                                setSettleProofFile(e.target.files?.[0] ?? null)
                              }
                              className="block w-full text-[11px] text-slate-700"
                            />
                            <button
                              type="button"
                              disabled={updatingPayout}
                              onClick={() =>
                                handleTransitionPayout(p.id, 'SETTLED', {
                                  proof: settleProofFile,
                                })
                              }
                              className="w-full rounded-lg bg-emerald-700 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              {updatingPayout
                                ? 'Menyimpan...'
                                : 'Konfirmasi Sudah Ditransfer'}
                            </button>
                          </div>
                        )}

                        {failingPayoutId === p.id && (
                          <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-2.5">
                            <input
                              type="text"
                              placeholder="Alasan pembatalan / gagal transfer"
                              value={failReason}
                              onChange={(e) => setFailReason(e.target.value)}
                              className="w-full rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-[11px]"
                            />
                            <button
                              type="button"
                              disabled={updatingPayout || !failReason.trim()}
                              onClick={() =>
                                handleTransitionPayout(p.id, 'FAILED', {
                                  failureReason: failReason.trim(),
                                })
                              }
                              className="w-full rounded-lg bg-red-700 py-1.5 text-[11px] font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                            >
                              Konfirmasi Payout Gagal
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Form Catat Pengeluaran Kas + Foto Nota */}
            <form
              onSubmit={handleAddExpense}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
            >
              <h2 className="text-sm font-bold text-slate-950">
                Catat Pengeluaran Kas RT
              </h2>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Sumber Dana
                </label>
                <select
                  value={expenseSource}
                  onChange={(e) =>
                    setExpenseSource(
                      e.target.value as 'CASH_HAND' | 'DIGITAL_PG'
                    )
                  }
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="CASH_HAND">
                    Cash di Bendahara (Tersedia: Rp{' '}
                    {(kasSummary?.availableKas.cashHand ?? 0).toLocaleString(
                      'id-ID'
                    )}
                    )
                  </option>
                  <option value="DIGITAL_PG">
                    Digital PG (Tersedia: Rp{' '}
                    {(
                      kasSummary?.availableKas.withdrawableDigitalPg ??
                      kasSummary?.availableKas.digitalPg ??
                      0
                    ).toLocaleString('id-ID')}
                    )
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nominal Pengeluaran
                </label>
                <CurrencyInput
                  placeholder="15.000"
                  value={expenseAmount}
                  onChange={setExpenseAmount}
                  className="mt-1"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Keterangan Keperluan
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Beli kopi & gorengan pos ronda"
                  value={expenseDesc}
                  onChange={(e) => setExpenseDesc(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>
              <ReceiptDropzone
                file={expenseFile}
                status={expenseUploadStatus}
                onFileChange={setExpenseFile}
              />
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={expenseIsPublic}
                  onChange={(e) => setExpenseIsPublic(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>
                  Tampilkan pengeluaran ini di laporan warga (centang untuk
                  pengeluaran besar)
                </span>
              </label>
              <button
                type="submit"
                disabled={
                  expenseUploadStatus === 'uploading' ||
                  !expenseAmount ||
                  Number(expenseAmount) <= 0 ||
                  !expenseDesc.trim()
                }
                className="min-h-[48px] w-full rounded-lg bg-slate-900 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {expenseUploadStatus === 'uploading'
                  ? 'Mengunggah...'
                  : 'Simpan Pengeluaran'}
              </button>
            </form>
            </div>
          </div>
        )}

        {/* TAB 6 (Header): Manajemen Akun & Tambah Rumah */}
        {tab === 'accounts' && (
          <div className="space-y-4 md:grid md:grid-cols-12 md:items-start md:gap-6 md:space-y-0">
            <form
              onSubmit={handleAddHouse}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 md:col-span-6 md:p-5"
            >
                <div>
                  <h2 className="text-sm font-bold text-slate-950">
                    Tambah Rumah Baru
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Saldo awal Rp 0 &amp; tarif default Rp 1.000/malam (diatur
                    mandiri oleh warga). Klik rumah di tab{' '}
                    <strong>Beranda</strong> untuk isi setoran tunai &amp; atur
                    akun.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nomor Rumah / Blok <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: C-01"
                    value={houseNumber}
                    onChange={(e) => setHouseNumber(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nama Kepala Keluarga <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Keluarga Budi"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nomor HP Warga (Opsional)
                  </label>
                  <input
                    type="tel"
                    placeholder="Contoh: 081234567890"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Jika diisi, otomatis dibuatkan akun login Warga dengan PIN
                    default <strong>123456</strong>.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={!houseNumber.trim() || !ownerName.trim()}
                  className="min-h-[44px] w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Simpan Rumah
                </button>
              </form>

              <form
                onSubmit={handleCreateUser}
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 md:col-span-6 md:p-5"
              >
              <div>
                <div className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4 shrink-0 text-slate-700" />
                  <h2 className="text-sm font-bold text-slate-950">
                    Buat Akun Pengguna Baru
                  </h2>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Satu rumah boleh memiliki beberapa akun anggota keluarga agar
                  bisa saling bantu top-up dan memantau saldo.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Ibu Dewi"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nomor HP (untuk Login)
                </label>
                <input
                  type="tel"
                  placeholder="0812xxxxxxxx"
                  value={newUserPhone}
                  onChange={(e) => setNewUserPhone(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Peran (Role)
                </label>
                <select
                  value={newUserRole}
                  onChange={(e) =>
                    setNewUserRole(e.target.value as 'WARGA' | 'BENDAHARA')
                  }
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="WARGA">Warga (ikut jadwal ronda)</option>
                  <option value="BENDAHARA">Bendahara / Admin RT</option>
                </select>
              </div>
              {newUserRole === 'WARGA' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Pilih Rumah
                  </label>
                  <select
                    value={newUserHouseId}
                    onChange={(e) => setNewUserHouseId(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  >
                    <option value="">-- Pilih Rumah --</option>
                    {houses.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.houseNumber} — {h.ownerName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  PIN Awal (min. 6 karakter)
                </label>
                <input
                  type="text"
                  minLength={6}
                  value={newUserPin}
                  onChange={(e) => setNewUserPin(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={
                  !newUserName.trim() ||
                  !newUserPhone.trim() ||
                  newUserPin.length < 6 ||
                  (newUserRole === 'WARGA' && !newUserHouseId)
                }
                className="min-h-[44px] w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Buat Akun
              </button>
            </form>

            <div className="space-y-4 md:hidden">
              <PushNotificationCard />
              <ChangePinCard />
            </div>

            {/* Daftar Semua Akun Pengguna */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 md:col-span-12 md:p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-950">
                  Daftar Semua Akun Pengguna ({allUsers.length})
                </h2>
                <button
                  type="button"
                  onClick={loadUsers}
                  className="text-xs font-semibold text-slate-600 underline hover:text-slate-900"
                >
                  Muat Ulang
                </button>
              </div>
              {allUsers.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada akun.</p>
              ) : (
                <>
                  {/* Mobile User List */}
                  <div className="divide-y divide-slate-100 md:hidden">
                    {allUsers.map((u) => (
                      <div
                        key={u.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-950">
                            {u.name}{' '}
                            {!u.isActive && (
                              <span className="ml-1 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                Nonaktif
                              </span>
                            )}
                          </p>
                          <p className="text-slate-600">
                            {u.phone} • <strong>{u.role}</strong>
                            {u.house ? ` • Rumah ${u.house.houseNumber}` : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(u);
                              setEditUserName(u.name);
                              setEditUserPhone(u.phone);
                              setEditUserRole(u.role);
                              setEditUserHouseId(u.houseId ?? '');
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setResetPinTarget({ id: u.id, name: u.name })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Reset PIN
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleUserActive(u)}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                              u.isActive
                                ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            }`}
                          >
                            {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop User Table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          <th className="py-2.5 pl-3 pr-3">Nama Lengkap</th>
                          <th className="px-3 py-2.5">Nomor HP</th>
                          <th className="px-3 py-2.5">Peran</th>
                          <th className="px-3 py-2.5">Rumah</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">Daftar Pada</th>
                          <th className="py-2.5 pl-3 pr-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {allUsers.map((u) => (
                          <tr key={u.id} className="hover:bg-slate-50/80">
                            <td className="py-3 pl-3 pr-3 font-bold text-slate-950">
                              {u.name}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-slate-700 tabular-nums">
                              {u.phone}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  u.role === 'BENDAHARA'
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {u.role}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                              {u.house ? `Rumah ${u.house.houseNumber}` : '—'}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3">
                              {u.isActive ? (
                                <span className="inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                  Aktif
                                </span>
                              ) : (
                                <span className="inline-flex rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                                  Nonaktif
                                </span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-slate-500 tabular-nums">
                              {u.createdAt
                                ? `${formatWibDateTime(u.createdAt)} WIB`
                                : '—'}
                            </td>
                            <td className="whitespace-nowrap py-2.5 pl-3 pr-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  title={`Edit ${u.name}`}
                                  aria-label={`Edit ${u.name}`}
                                  onClick={() => {
                                    setEditingUser(u);
                                    setEditUserName(u.name);
                                    setEditUserPhone(u.phone);
                                    setEditUserRole(u.role);
                                    setEditUserHouseId(u.houseId ?? '');
                                  }}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title={`Reset PIN ${u.name}`}
                                  aria-label={`Reset PIN ${u.name}`}
                                  onClick={() =>
                                    setResetPinTarget({ id: u.id, name: u.name })
                                  }
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                                >
                                  <KeyRound className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title={
                                    u.isActive
                                      ? `Nonaktifkan ${u.name}`
                                      : `Aktifkan ${u.name}`
                                  }
                                  aria-label={
                                    u.isActive
                                      ? `Nonaktifkan ${u.name}`
                                      : `Aktifkan ${u.name}`
                                  }
                                  onClick={() => handleToggleUserActive(u)}
                                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${
                                    u.isActive
                                      ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                      : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                  }`}
                                >
                                  {u.isActive ? (
                                    <UserX className="h-3.5 w-3.5" />
                                  ) : (
                                    <UserCheck className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        {/* TAB 7 (Desktop Only): Pengaturan Notifikasi & PIN */}
        {tab === 'settings' && (
          <div className="space-y-4 md:grid md:grid-cols-2 md:items-start md:gap-6 md:space-y-0">
            <PushNotificationCard />
            <ChangePinCard />
          </div>
        )}
      </main>

      {/* Modal Edit Akun */}
      {editingUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs print:hidden"
        >
          <form
            onSubmit={handleSaveEditUser}
            className="w-full max-w-sm space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl md:max-w-md md:p-6"
          >
            <h3 className="text-base font-bold text-slate-950">
              Edit Akun Pengguna
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Nama Lengkap
              </label>
              <input
                type="text"
                value={editUserName}
                onChange={(e) => setEditUserName(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Nomor HP
              </label>
              <input
                type="tel"
                value={editUserPhone}
                onChange={(e) => setEditUserPhone(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Peran
              </label>
              <select
                value={editUserRole}
                onChange={(e) =>
                  setEditUserRole(e.target.value as 'WARGA' | 'BENDAHARA')
                }
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              >
                <option value="WARGA">Warga (ikut jadwal ronda)</option>
                <option value="BENDAHARA">Bendahara / Admin RT</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Rumah (opsional untuk Bendahara)
              </label>
              <select
                value={editUserHouseId}
                onChange={(e) => setEditUserHouseId(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              >
                <option value="">-- Tidak terhubung --</option>
                {houses.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.houseNumber} — {h.ownerName}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingUser}
                className="min-h-[40px] rounded-lg bg-slate-900 text-xs font-semibold text-white disabled:opacity-50"
              >
                {savingUser ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Konfirmasi Batalkan / Koreksi */}
      {voidTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs print:hidden"
        >
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xl md:max-w-md md:p-6">
            <h3 className="text-base font-bold text-slate-950">
              Batalkan Transaksi
            </h3>
            <p className="text-xs text-slate-700">
              Anda akan membatalkan: <strong>{voidTarget.label}</strong>.
              Riwayat lama tetap disimpan demi keamanan pembukuan.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Alasan pembatalan (min. 3 karakter)
              </label>
              <input
                type="text"
                placeholder="Contoh: Salah ketik nominal / salah rumah"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={submittingVoid}
                onClick={() => {
                  setVoidTarget(null);
                  setVoidReason('');
                }}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submittingVoid || voidReason.trim().length < 3}
                onClick={handleConfirmVoid}
                className="min-h-[40px] rounded-lg bg-red-700 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
              >
                {submittingVoid ? 'Memproses...' : 'Ya, Batalkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Tambah ke Jadwal yang Sudah Ada */}
      {confirmAddScheduleOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs print:hidden"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl md:max-w-md md:p-6">
            <h3 className="text-base font-bold text-slate-950">
              Konfirmasi Tambah Jadwal
            </h3>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-700 md:text-sm">
              Tambahkan{' '}
              <strong>
                {patrolUsers
                  .filter((u) => scheduleUserIds.includes(u.id))
                  .map((u) => u.name)
                  .join(', ')}
              </strong>{' '}
              ke jadwal hari <strong>{DAY_NAMES_ID[scheduleDay]}</strong> yang
              sudah ada?
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={addingSchedule}
                onClick={() => setConfirmAddScheduleOpen(false)}
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={addingSchedule}
                onClick={submitAddSchedule}
                className="min-h-[42px] rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {addingSchedule ? 'Menambahkan...' : 'Ya, Tambahkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Anggota dari Jadwal */}
      {deleteScheduleTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs print:hidden"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl md:max-w-md md:p-6">
            <div className="flex items-center gap-2.5 text-red-700">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <h3 className="text-base font-bold text-slate-950">
                Konfirmasi Hapus Jadwal
              </h3>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-700 md:text-sm">
              Hapus <strong>{deleteScheduleTarget.userName}</strong> dari jadwal
              ronda hari <strong>{deleteScheduleTarget.dayName}</strong>?
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={deletingScheduleId !== null}
                onClick={() => setDeleteScheduleTarget(null)}
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingScheduleId !== null}
                onClick={confirmDeleteSchedule}
                className="min-h-[42px] rounded-lg bg-red-700 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
              >
                {deletingScheduleId !== null ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Reset PIN */}
      {resetPinTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs print:hidden"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl md:max-w-md md:p-6">
            <div className="flex items-center gap-2.5 text-amber-700">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <h3 className="text-base font-bold text-slate-950">
                Konfirmasi Reset PIN
              </h3>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-700">
              PIN untuk <strong>{resetPinTarget.name}</strong> akan direset ke
              mode default (<strong>123456</strong>). Jangan lupa memberitahu{' '}
              <strong>{resetPinTarget.name}</strong> tentang PIN barunya.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={resettingPin}
                onClick={() => setResetPinTarget(null)}
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resettingPin}
                onClick={confirmResetUserPin}
                className="min-h-[42px] rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {resettingPin ? 'Mereset...' : 'Ya, Reset PIN'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Sukses */}
      <SuccessToast
        message={toast}
        onClose={() => setToast('')}
        offsetDesktop
      />

      {/* Bottom Navigation Bar (Mobile Only) */}
      <nav
        aria-label="Navigasi Bendahara"
        className="fixed bottom-0 left-1/2 z-20 grid w-full max-w-md -translate-x-1/2 grid-cols-5 border-t border-slate-200 bg-white px-1.5 py-1.5 md:hidden print:hidden"
      >
        {navItems
          .filter((item) => !item.desktopOnly)
          .map((item) => {
          const Icon = item.icon;
          const isActive = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                item.onSelect?.();
              }}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg text-[10px] font-semibold transition-colors ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      </div>
    </div>
  );
}
