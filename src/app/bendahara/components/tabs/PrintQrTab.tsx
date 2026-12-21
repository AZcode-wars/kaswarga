'use client';

import { Printer } from 'lucide-react';
import QrStickerCard from '@/components/QrStickerCard';
import { Skeleton } from '@/components/ui/skeleton';
import type { House } from '../../types';

interface PrintQrTabProps {
  houses: House[];
  loadingHouses: boolean;
  patrolStartHour: number;
  patrolEndHour: number;
}

export default function PrintQrTab({
  houses,
  loadingHouses,
  patrolStartHour,
  patrolEndHour,
}: PrintQrTabProps) {
  return (
    <div className="space-y-4 print:space-y-0">
      <div className="space-y-2 md:flex md:items-center md:justify-between md:gap-4 md:space-y-0 md:rounded-xl md:border md:border-slate-200 md:bg-white md:px-5 md:py-4 print:hidden">
        <div className="hidden md:block">
          <h2 className="text-sm font-bold text-slate-950">
            Cetak Stiker QR Rumah ({houses.length} stiker)
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Format otomatis: <strong>A4 Lanskap</strong> (2 stiker ukuran{' '}
            <strong>A5</strong> berjejer per halaman PDF).
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 md:min-h-[42px] md:w-auto md:px-5 md:py-2"
        >
          <Printer className="h-4 w-4" />
          <span>Simpan PDF / Cetak Semua Stiker QR</span>
        </button>
        <p className="text-center text-[11px] text-slate-600 md:hidden">
          Format otomatis: <strong>A4 Lanskap</strong> (2 stiker ukuran{' '}
          <strong>A5</strong> berjejer per halaman PDF).
        </p>
      </div>

      {loadingHouses ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="flex flex-col items-center space-y-3 rounded-xl border border-slate-200 bg-white p-6"
            >
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-44 w-44 rounded-xl" />
              <Skeleton className="h-3.5 w-40" />
            </div>
          ))}
        </div>
      ) : (
        Array.from({ length: Math.ceil(houses.length / 2) }, (_, pageIdx) => {
          const pair = houses.slice(pageIdx * 2, pageIdx * 2 + 2);
          return (
            <div
              key={pageIdx}
              className="space-y-4 md:grid md:grid-cols-2 md:gap-4 md:space-y-0 print:grid print:h-[192mm] print:grid-cols-2 print:gap-5 print:space-y-0 print:break-after-page last:print:break-after-auto"
            >
              {pair.map((h) => (
                <QrStickerCard
                  key={h.id}
                  houseNumber={h.houseNumber}
                  ownerName={h.ownerName}
                  qrToken={h.qrToken}
                  startHour={patrolStartHour}
                  endHour={patrolEndHour}
                  isActive={h.isActive}
                />
              ))}
            </div>
          );
        })
      )}
    </div>
  );
}
