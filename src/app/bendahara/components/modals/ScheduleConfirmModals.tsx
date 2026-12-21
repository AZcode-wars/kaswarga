'use client';

import { AlertCircle } from 'lucide-react';
import { DAY_NAMES_ID } from '@/lib/patrol-date';
import type { DeleteScheduleTarget, PatrolUser } from '../../types';

interface ScheduleConfirmModalsProps {
  confirmAddScheduleOpen: boolean;
  addingSchedule: boolean;
  patrolUsers: PatrolUser[];
  scheduleUserIds: string[];
  scheduleDay: number;
  onCloseAddSchedule: () => void;
  onConfirmAddSchedule: () => void;
  deleteScheduleTarget: DeleteScheduleTarget | null;
  deletingScheduleId: string | null;
  onCloseDeleteSchedule: () => void;
  onConfirmDeleteSchedule: () => void;
}

export default function ScheduleConfirmModals({
  confirmAddScheduleOpen,
  addingSchedule,
  patrolUsers,
  scheduleUserIds,
  scheduleDay,
  onCloseAddSchedule,
  onConfirmAddSchedule,
  deleteScheduleTarget,
  deletingScheduleId,
  onCloseDeleteSchedule,
  onConfirmDeleteSchedule,
}: ScheduleConfirmModalsProps) {
  return (
    <>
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
                onClick={onCloseAddSchedule}
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={addingSchedule}
                onClick={onConfirmAddSchedule}
                className="min-h-[42px] rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {addingSchedule ? 'Menambahkan...' : 'Ya, Tambahkan'}
              </button>
            </div>
          </div>
        </div>
      )}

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
                onClick={onCloseDeleteSchedule}
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingScheduleId !== null}
                onClick={onConfirmDeleteSchedule}
                className="min-h-[42px] rounded-lg bg-red-700 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
              >
                {deletingScheduleId !== null ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
