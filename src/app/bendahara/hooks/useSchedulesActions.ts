'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { DAY_NAMES_ID } from '@/lib/patrol-date';
import type { DeleteScheduleTarget, Schedule } from '../types';

interface UseSchedulesActionsDeps {
  schedules: Schedule[];
  patrolStartHour: number;
  patrolEndHour: number;
  setError: (msg: string) => void;
  setToast: (msg: string) => void;
  loadSchedules: () => Promise<void>;
}

export function useSchedulesActions({
  schedules,
  patrolStartHour,
  patrolEndHour,
  setError,
  setToast,
  loadSchedules,
}: UseSchedulesActionsDeps) {
  const router = useRouter();
  const [savingHours, setSavingHours] = useState(false);
  const [showPatrolHoursInfo, setShowPatrolHoursInfo] = useState(false);
  const [showScheduleInfo, setShowScheduleInfo] = useState(false);
  const [addingSchedule, setAddingSchedule] = useState(false);
  const [confirmAddScheduleOpen, setConfirmAddScheduleOpen] = useState(false);
  const [deleteScheduleTarget, setDeleteScheduleTarget] =
    useState<DeleteScheduleTarget | null>(null);
  const [deletingScheduleId, setDeletingScheduleId] = useState<string | null>(
    null
  );

  // Form jadwal ronda (0 = Ahad, 1 = Senin, ..., 6 = Sabtu)
  const [scheduleDay, setScheduleDay] = useState<number>(1);
  const [scheduleUserIds, setScheduleUserIds] = useState<string[]>([]);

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

  return {
    savingHours,
    showPatrolHoursInfo,
    setShowPatrolHoursInfo,
    showScheduleInfo,
    setShowScheduleInfo,
    addingSchedule,
    confirmAddScheduleOpen,
    setConfirmAddScheduleOpen,
    deleteScheduleTarget,
    setDeleteScheduleTarget,
    deletingScheduleId,
    scheduleDay,
    setScheduleDay,
    scheduleUserIds,
    handleSavePatrolHours,
    toggleScheduleUser,
    submitAddSchedule,
    handleAddSchedule,
    confirmDeleteSchedule,
  };
}
