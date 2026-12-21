'use client';

import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Banknote, RotateCcw } from 'lucide-react';
import CurrencyInput from '@/components/CurrencyInput';
import type { House, ResetPinTarget } from '../types';

interface HouseDetailViewProps {
  house: House;
  editHouseNumber: string;
  setEditHouseNumber: (v: string) => void;
  editOwnerName: string;
  setEditOwnerName: (v: string) => void;
  editDailyRate: string;
  savingHouse: boolean;
  cashAmount: string;
  setCashAmount: (v: string) => void;
  onBack: () => void;
  onUpdateHouse: (e: React.FormEvent) => void;
  onRegenerateQr: (house: House) => void;
  onToggleHouseActive: (house: House) => void;
  onResetPin: (target: ResetPinTarget) => void;
  onCashTopup: (e: React.FormEvent) => void;
}

export default function HouseDetailView({
  house,
  editHouseNumber,
  setEditHouseNumber,
  editOwnerName,
  setEditOwnerName,
  editDailyRate,
  savingHouse,
  cashAmount,
  setCashAmount,
  onBack,
  onUpdateHouse,
  onRegenerateQr,
  onToggleHouseActive,
  onResetPin,
  onCashTopup,
}: HouseDetailViewProps) {
  return (
    <div className="space-y-4 md:space-y-6">
      <button
        type="button"
        onClick={onBack}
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
            {house.houseNumber} — {house.ownerName}
          </h2>
          <div className="mt-1.5 flex flex-col gap-0.5 md:flex-row md:items-center md:gap-4">
            <p className="text-xs text-slate-600 tabular-nums md:text-sm">
              Saldo Aktif:{' '}
              <strong className="text-slate-950">
                Rp {house.activeBalance.toLocaleString('id-ID')}
              </strong>
            </p>
            <p className="text-xs text-slate-600 tabular-nums md:text-sm">
              Tarif Jimpitan: Rp {house.dailyRate.toLocaleString('id-ID')}/malam
            </p>
          </div>
          <p className="mt-1.5 font-mono text-[10px] text-slate-400 md:text-xs">
            {house.qrToken}
          </p>
        </div>
        <div className="rounded-lg border border-slate-100 bg-white p-1.5 md:p-2">
          <div className="md:hidden">
            <QRCodeSVG value={house.qrToken} size={72} />
          </div>
          <div className="hidden md:block">
            <QRCodeSVG value={house.qrToken} size={88} />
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
            <form onSubmit={onUpdateHouse} className="space-y-2.5">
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
                onClick={() => onRegenerateQr(house)}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Buat Ulang Kode QR</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleHouseActive(house)}
                className={`inline-flex min-h-[38px] items-center rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  house.isActive === false
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {house.isActive === false
                  ? 'Aktifkan Kembali Rumah'
                  : 'Arsipkan Rumah (Pindah)'}
              </button>
            </div>
          </div>

          {/* Akun Warga Terhubung & Reset PIN */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 md:p-5">
            <h3 className="text-sm font-bold text-slate-950">
              Akun Warga Terhubung ({house.users.length})
            </h3>
            {house.users.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada akun warga terhubung ke rumah ini. Buat akun di tab{' '}
                <strong>Akun</strong>.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {house.users.map((u) => (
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
                      onClick={() => onResetPin({ id: u.id, name: u.name })}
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
            onSubmit={onCashTopup}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 md:p-5"
          >
            <div className="flex items-center gap-2">
              <Banknote className="h-4 w-4 text-slate-700" />
              <h3 className="text-sm font-bold text-slate-950">
                Terima Setoran Tunai ({house.houseNumber})
              </h3>
            </div>
            <p className="text-xs text-slate-600">
              Uang tunai dicatat ke dompet warga dan langsung siap dipindai
              petugas ronda malam ini.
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
