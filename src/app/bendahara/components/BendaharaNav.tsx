'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { Home, LogOut, ShieldAlert, Wallet } from 'lucide-react';
import type { TabKey } from '../types';

export interface BendaharaNavItem {
  key: TabKey;
  label: string;
  title: string;
  icon: LucideIcon;
  desktopOnly?: boolean;
  onSelect?: () => void;
}

interface BendaharaSidebarProps {
  navItems: BendaharaNavItem[];
  activeTab: TabKey;
  userName: string;
  onSelectTab: (item: BendaharaNavItem) => void;
  onLogout: () => void;
}

export function BendaharaSidebar({
  navItems,
  activeTab,
  userName,
  onSelectTab,
  onLogout,
}: BendaharaSidebarProps) {
  return (
    <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-20 md:flex md:w-64 md:flex-col md:border-r md:border-slate-200 md:bg-white print:hidden">
      <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
        <img
          src="/logo-mark.svg"
          alt="Logo KasWarga"
          className="h-9 w-9 shrink-0 object-contain"
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-slate-950">KasWarga</p>
          <p className="truncate text-[11px] font-medium text-slate-500">
            Dashboard Bendahara
          </p>
        </div>
      </div>

      <nav aria-label="Sidebar Bendahara" className="flex-1 space-y-1 p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelectTab(item)}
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
          onClick={onLogout}
          aria-label="Keluar dari akun"
          className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Keluar</span>
        </button>
      </div>
    </aside>
  );
}

interface BendaharaHeadersProps {
  activeTitle: string;
  userName: string;
  canPatrolToday: boolean;
  hasHouse: boolean;
  isProduction: boolean;
  onLogout: () => void;
}

export function BendaharaHeaders({
  activeTitle,
  userName,
  canPatrolToday,
  hasHouse,
  isProduction,
  onLogout,
}: BendaharaHeadersProps) {
  return (
    <>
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
            <p className="text-xs text-slate-600">Bendahara • {userName}</p>
          </div>
        </div>
        <button
          onClick={onLogout}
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
          <h1 className="text-lg font-bold text-slate-950">{activeTitle}</h1>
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
    </>
  );
}

export function BendaharaMobileQuickCards({
  canPatrolToday,
  hasHouse,
  isProduction,
}: {
  canPatrolToday: boolean;
  hasHouse: boolean;
  isProduction: boolean;
}) {
  if (!canPatrolToday && !hasHouse) return null;

  return (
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
  );
}

export function BendaharaBottomNav({
  navItems,
  activeTab,
  onSelectTab,
}: {
  navItems: BendaharaNavItem[];
  activeTab: TabKey;
  onSelectTab: (item: BendaharaNavItem) => void;
}) {
  return (
    <nav
      aria-label="Navigasi Bendahara"
      className="fixed bottom-0 left-1/2 z-20 grid w-full max-w-md -translate-x-1/2 grid-cols-5 border-t border-slate-200 bg-white px-1.5 py-1.5 md:hidden print:hidden"
    >
      {navItems
        .filter((item) => !item.desktopOnly)
        .map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelectTab(item)}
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
  );
}
