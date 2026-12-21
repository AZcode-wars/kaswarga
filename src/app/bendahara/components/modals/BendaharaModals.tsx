'use client';

import { AlertCircle } from 'lucide-react';
import type {
  House,
  ManagedUser,
  ResetPinTarget,
  VoidTarget,
} from '../../types';

interface EditUserModalProps {
  editingUser: ManagedUser | null;
  houses: House[];
  editUserName: string;
  setEditUserName: (v: string) => void;
  editUserPhone: string;
  setEditUserPhone: (v: string) => void;
  editUserRole: 'WARGA' | 'BENDAHARA';
  setEditUserRole: (v: 'WARGA' | 'BENDAHARA') => void;
  editUserHouseId: string;
  setEditUserHouseId: (v: string) => void;
  savingUser: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function EditUserModal({
  editingUser,
  houses,
  editUserName,
  setEditUserName,
  editUserPhone,
  setEditUserPhone,
  editUserRole,
  setEditUserRole,
  editUserHouseId,
  setEditUserHouseId,
  savingUser,
  onClose,
  onSubmit,
}: EditUserModalProps) {
  if (!editingUser) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs print:hidden"
    >
      <form
        onSubmit={onSubmit}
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
            onClick={onClose}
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
  );
}

interface VoidTransactionModalProps {
  voidTarget: VoidTarget | null;
  voidReason: string;
  setVoidReason: (v: string) => void;
  submittingVoid: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function VoidTransactionModal({
  voidTarget,
  voidReason,
  setVoidReason,
  submittingVoid,
  onClose,
  onConfirm,
}: VoidTransactionModalProps) {
  if (!voidTarget) return null;

  return (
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
          Anda akan membatalkan: <strong>{voidTarget.label}</strong>. Riwayat
          lama tetap disimpan demi keamanan pembukuan.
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
            onClick={onClose}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={submittingVoid || voidReason.trim().length < 3}
            onClick={onConfirm}
            className="min-h-[40px] rounded-lg bg-red-700 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
          >
            {submittingVoid ? 'Memproses...' : 'Ya, Batalkan'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResetPinModalProps {
  resetPinTarget: ResetPinTarget | null;
  resettingPin: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function ResetPinModal({
  resetPinTarget,
  resettingPin,
  onClose,
  onConfirm,
}: ResetPinModalProps) {
  if (!resetPinTarget) return null;

  return (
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
          PIN untuk <strong>{resetPinTarget.name}</strong> akan direset ke mode
          default (<strong>123456</strong>). Jangan lupa memberitahu{' '}
          <strong>{resetPinTarget.name}</strong> tentang PIN barunya.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={resettingPin}
            onClick={onClose}
            className="min-h-[42px] rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={resettingPin}
            onClick={onConfirm}
            className="min-h-[42px] rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {resettingPin ? 'Mereset...' : 'Ya, Reset PIN'}
          </button>
        </div>
      </div>
    </div>
  );
}
