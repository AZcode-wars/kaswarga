'use client';

import { QRCodeSVG } from 'qrcode.react';
import { ChevronRight, Search } from 'lucide-react';
import type { KasSummaryData } from '@/components/KasTransparencyCard';
import TonightPatrolCard from '@/components/TonightPatrolCard';
import { Skeleton } from '@/components/ui/skeleton';
import HouseDetailView from '../HouseDetailView';
import type { House, ResetPinTarget } from '../../types';

interface HousesTabProps {
  houses: House[];
  loadingHouses: boolean;
  loadingKas: boolean;
  kasSummary: KasSummaryData | null;
  selectedHouseId: string | null;
  setSelectedHouseId: (id: string | null) => void;
  houseSearch: string;
  setHouseSearch: (v: string) => void;
  houseStatusFilter: 'ALL' | 'ACTIVE' | 'ARCHIVED';
  setHouseStatusFilter: (v: 'ALL' | 'ACTIVE' | 'ARCHIVED') => void;
  editHouseNumber: string;
  setEditHouseNumber: (v: string) => void;
  editOwnerName: string;
  setEditOwnerName: (v: string) => void;
  editDailyRate: string;
  savingHouse: boolean;
  cashAmount: string;
  setCashAmount: (v: string) => void;
  onSelectHouse: (house: House) => void;
  onUpdateHouse: (e: React.FormEvent) => void;
  onRegenerateQr: (house: House) => void;
  onToggleHouseActive: (house: House) => void;
  onResetPin: (target: ResetPinTarget) => void;
  onCashTopup: (e: React.FormEvent) => void;
}

export default function HousesTab({
  houses,
  loadingHouses,
  loadingKas,
  kasSummary,
  selectedHouseId,
  setSelectedHouseId,
  houseSearch,
  setHouseSearch,
  houseStatusFilter,
  setHouseStatusFilter,
  editHouseNumber,
  setEditHouseNumber,
  editOwnerName,
  setEditOwnerName,
  editDailyRate,
  savingHouse,
  cashAmount,
  setCashAmount,
  onSelectHouse,
  onUpdateHouse,
  onRegenerateQr,
  onToggleHouseActive,
  onResetPin,
  onCashTopup,
}: HousesTabProps) {
  const selectedHouse = selectedHouseId
    ? houses.find((h) => h.id === selectedHouseId) ?? null
    : null;

  if (selectedHouse) {
    return (
      <HouseDetailView
        house={selectedHouse}
        editHouseNumber={editHouseNumber}
        setEditHouseNumber={setEditHouseNumber}
        editOwnerName={editOwnerName}
        setEditOwnerName={setEditOwnerName}
        editDailyRate={editDailyRate}
        savingHouse={savingHouse}
        cashAmount={cashAmount}
        setCashAmount={setCashAmount}
        onBack={() => setSelectedHouseId(null)}
        onUpdateHouse={onUpdateHouse}
        onRegenerateQr={onRegenerateQr}
        onToggleHouseActive={onToggleHouseActive}
        onResetPin={onResetPin}
        onCashTopup={onCashTopup}
      />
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
                  onClick={() => onSelectHouse(h)}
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
                        <th className="py-2.5 pl-3 pr-5 text-right">
                          QR &amp; Kelola
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredHouses.map((h) => (
                        <tr
                          key={h.id}
                          onClick={() => onSelectHouse(h)}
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
}
