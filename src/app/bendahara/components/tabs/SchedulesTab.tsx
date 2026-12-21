'use client';

import { Info, Trash2 } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { DAY_NAMES_ID } from '@/lib/patrol-date';
import type { DeleteScheduleTarget, PatrolUser, Schedule } from '../../types';

interface SchedulesTabProps {
  schedules: Schedule[];
  patrolUsers: PatrolUser[];
  loadingSchedules: boolean;
  patrolStartHour: number;
  setPatrolStartHour: (h: number) => void;
  patrolEndHour: number;
  setPatrolEndHour: (h: number) => void;
  savingHours: boolean;
  showPatrolHoursInfo: boolean;
  setShowPatrolHoursInfo: React.Dispatch<React.SetStateAction<boolean>>;
  showScheduleInfo: boolean;
  setShowScheduleInfo: React.Dispatch<React.SetStateAction<boolean>>;
  scheduleDay: number;
  setScheduleDay: (d: number) => void;
  scheduleUserIds: string[];
  addingSchedule: boolean;
  deletingScheduleId: string | null;
  onSavePatrolHours: (e: React.FormEvent) => void;
  onAddSchedule: (e: React.FormEvent) => void;
  onToggleScheduleUser: (id: string) => void;
  onRequestDeleteSchedule: (target: DeleteScheduleTarget) => void;
}

export default function SchedulesTab({
  schedules,
  patrolUsers,
  loadingSchedules,
  patrolStartHour,
  setPatrolStartHour,
  patrolEndHour,
  setPatrolEndHour,
  savingHours,
  showPatrolHoursInfo,
  setShowPatrolHoursInfo,
  showScheduleInfo,
  setShowScheduleInfo,
  scheduleDay,
  setScheduleDay,
  scheduleUserIds,
  addingSchedule,
  deletingScheduleId,
  onSavePatrolHours,
  onAddSchedule,
  onToggleScheduleUser,
  onRequestDeleteSchedule,
}: SchedulesTabProps) {
  return (
    <div className="space-y-4 md:grid md:grid-cols-12 md:items-start md:gap-6 md:space-y-0">
      <div className="space-y-4 md:col-span-5 lg:sticky lg:top-24 lg:col-span-4">
        <form
          onSubmit={onSavePatrolHours}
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
                Scan QR rumah hanya diizinkan di rentang jam ini. Disimpan per
                jam bulat (menit otomatis diset ke :00).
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
          onSubmit={onAddSchedule}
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
                Akses Mode Ronda terbuka otomatis setiap minggu pada hari piket
                warga (hingga pukul {String(patrolEndHour).padStart(2, '0')}:00
                WIB dini hari berikutnya).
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
                Belum ada akun warga terdaftar. Buat akun terlebih dahulu di tab{' '}
                <strong>Akun</strong> atau isi Nomor HP saat menambah rumah.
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
                          onChange={() => onToggleScheduleUser(u.id)}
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
          Jadwal Mingguan (
          {loadingSchedules ? '...' : `${schedules.length} penugasan`})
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
                              onRequestDeleteSchedule({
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
  );
}
