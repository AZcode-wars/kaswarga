'use client';

import { UserPlus } from 'lucide-react';
import ChangePinCard from '@/components/ChangePinCard';
import PushNotificationCard from '@/components/PushNotificationCard';
import UserListCard from '../accounts/UserListCard';
import type { House, ManagedUser, ResetPinTarget } from '../../types';

interface AccountsTabProps {
  houses: House[];
  allUsers: ManagedUser[];
  houseNumber: string;
  setHouseNumber: (v: string) => void;
  ownerName: string;
  setOwnerName: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  newUserName: string;
  setNewUserName: (v: string) => void;
  newUserPhone: string;
  setNewUserPhone: (v: string) => void;
  newUserRole: 'WARGA' | 'BENDAHARA';
  setNewUserRole: (v: 'WARGA' | 'BENDAHARA') => void;
  newUserHouseId: string;
  setNewUserHouseId: (v: string) => void;
  newUserPin: string;
  setNewUserPin: (v: string) => void;
  onAddHouse: (e: React.FormEvent) => void;
  onCreateUser: (e: React.FormEvent) => void;
  onReloadUsers: () => void;
  onEditUser: (u: ManagedUser) => void;
  onResetPin: (target: ResetPinTarget) => void;
  onToggleUserActive: (u: ManagedUser) => void;
}

export default function AccountsTab({
  houses,
  allUsers,
  houseNumber,
  setHouseNumber,
  ownerName,
  setOwnerName,
  phone,
  setPhone,
  newUserName,
  setNewUserName,
  newUserPhone,
  setNewUserPhone,
  newUserRole,
  setNewUserRole,
  newUserHouseId,
  setNewUserHouseId,
  newUserPin,
  setNewUserPin,
  onAddHouse,
  onCreateUser,
  onReloadUsers,
  onEditUser,
  onResetPin,
  onToggleUserActive,
}: AccountsTabProps) {
  return (
    <div className="space-y-4 md:grid md:grid-cols-12 md:items-start md:gap-6 md:space-y-0">
      <form
        onSubmit={onAddHouse}
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 md:col-span-6 md:p-5"
      >
        <div>
          <h2 className="text-sm font-bold text-slate-950">
            Tambah Rumah Baru
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Saldo awal Rp 0 &amp; tarif default Rp 1.000/malam (diatur mandiri
            oleh warga). Klik rumah di tab <strong>Beranda</strong> untuk isi
            setoran tunai &amp; atur akun.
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
            Jika diisi, otomatis dibuatkan akun login Warga dengan PIN default{' '}
            <strong>123456</strong>.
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
        onSubmit={onCreateUser}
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
            Satu rumah boleh memiliki beberapa akun anggota keluarga agar bisa
            saling bantu top-up dan memantau saldo.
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

      <UserListCard
        allUsers={allUsers}
        onReloadUsers={onReloadUsers}
        onEditUser={onEditUser}
        onResetPin={onResetPin}
        onToggleUserActive={onToggleUserActive}
      />
    </div>
  );
}
