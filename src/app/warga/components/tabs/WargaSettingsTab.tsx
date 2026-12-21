'use client';

import { SlidersHorizontal } from 'lucide-react';
import ChangePinCard from '@/components/ChangePinCard';
import PushNotificationCard from '@/components/PushNotificationCard';
import CurrencyInput from '@/components/CurrencyInput';

interface WargaSettingsTabProps {
  hasHouse: boolean;
  dailyRate: string;
  setDailyRate: (v: string) => void;
  savingRate: boolean;
  rateErr: string;
  onSaveRate: (e: React.FormEvent) => void;
}

export default function WargaSettingsTab({
  hasHouse,
  dailyRate,
  setDailyRate,
  savingRate,
  rateErr,
  onSaveRate,
}: WargaSettingsTabProps) {
  return (
    <section className="space-y-4">
      <h2 className="text-base font-bold text-slate-950">Pengaturan</h2>
      {hasHouse && (
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-950">
              Tarif Jimpitan Per Malam
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Kelipatan Rp 500. Dipotong hanya saat rumah dipindai petugas ronda.
          </p>
          <form onSubmit={onSaveRate} className="mt-3 flex gap-2">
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
            <p className="mt-2 text-xs font-medium text-red-700">{rateErr}</p>
          )}
        </section>
      )}
      <PushNotificationCard />
      <ChangePinCard />
    </section>
  );
}
