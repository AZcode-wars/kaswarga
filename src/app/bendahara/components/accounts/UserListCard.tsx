'use client';

import { KeyRound, Pencil, UserCheck, UserX } from 'lucide-react';
import { formatWibDateTime } from '@/lib/patrol-date';
import type { ManagedUser, ResetPinTarget } from '../../types';

interface UserListCardProps {
  allUsers: ManagedUser[];
  onReloadUsers: () => void;
  onEditUser: (u: ManagedUser) => void;
  onResetPin: (target: ResetPinTarget) => void;
  onToggleUserActive: (u: ManagedUser) => void;
}

export default function UserListCard({
  allUsers,
  onReloadUsers,
  onEditUser,
  onResetPin,
  onToggleUserActive,
}: UserListCardProps) {
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 md:col-span-12 md:p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-950">
          Daftar Semua Akun Pengguna ({allUsers.length})
        </h2>
        <button
          type="button"
          onClick={onReloadUsers}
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
                    onClick={() => onEditUser(u)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onResetPin({ id: u.id, name: u.name })}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Reset PIN
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleUserActive(u)}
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
                      {u.createdAt ? `${formatWibDateTime(u.createdAt)} WIB` : '—'}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pl-3 pr-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title={`Edit ${u.name}`}
                          aria-label={`Edit ${u.name}`}
                          onClick={() => onEditUser(u)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title={`Reset PIN ${u.name}`}
                          aria-label={`Reset PIN ${u.name}`}
                          onClick={() => onResetPin({ id: u.id, name: u.name })}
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
                          onClick={() => onToggleUserActive(u)}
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
  );
}
