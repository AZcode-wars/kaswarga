'use client';

import { QRCodeSVG } from 'qrcode.react';
import { ScanLine } from 'lucide-react';
import { formatPatrolWindowWib } from '@/lib/patrol-date';

interface QrStickerCardProps {
  houseNumber: string;
  ownerName: string;
  qrToken: string;
  startHour?: number;
  endHour?: number;
  isActive?: boolean;
}

export default function QrStickerCard({
  houseNumber,
  ownerName,
  qrToken,
  startHour = 22,
  endHour = 4,
  isActive = true,
}: QrStickerCardProps) {
  const houseSizeClass =
    houseNumber.length <= 6
      ? 'text-5xl sm:text-6xl print:text-[54px]'
      : houseNumber.length <= 10
        ? 'text-4xl sm:text-5xl print:text-[42px]'
        : 'text-3xl sm:text-4xl print:text-[34px]';

  return (
    <div className="flex h-full flex-col rounded-2xl border-2 border-dashed border-slate-300 bg-white p-2.5 print:p-2">
      <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print:shadow-none">
        {/* Header Penanda Rumah (Trust Navy + Garis Emas) */}
        <div className="bg-slate-900 px-5 py-5 text-center text-white print:px-6 print:py-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-400 print:text-[10px]">
              KASWARGA &bull; JIMPITAN RESMI
            </p>
            {isActive === false && (
              <span className="rounded-full border border-amber-400/60 bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                Diarsipkan
              </span>
            )}
          </div>
          <p className="mt-2.5 text-xs font-bold uppercase tracking-[0.14em] text-slate-200 print:mt-2 print:text-[11px]">
            NOMOR RUMAH
          </p>
          <h3
            className={`mt-1 font-black leading-none tracking-tight text-white ${houseSizeClass}`}
          >
            {houseNumber}
          </h3>
          <p className="mt-2.5 text-lg font-extrabold uppercase tracking-wide text-white sm:text-xl print:mt-2 print:text-lg">
            {ownerName}
          </p>
        </div>

        {/* Garis Emas */}
        <div className="h-1.5 w-full bg-amber-500" />

        {/* Body QR dengan Bingkai + Pill Badge */}
        <div className="flex flex-1 flex-col items-center justify-center px-5 pb-4 pt-7 print:px-5 print:pb-3 print:pt-6">
          <div className="relative flex w-full max-w-[300px] flex-col items-center rounded-2xl border-2 border-slate-900 bg-white px-5 pb-4 pt-7 print:max-w-[260px] print:px-4 print:pb-3 print:pt-6">
            <div className="absolute -top-3.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-900 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white shadow-xs">
              <ScanLine className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>SCAN JIMPITAN</span>
            </div>

            <QRCodeSVG
              value={qrToken}
              size={240}
              className="h-auto w-full max-w-[210px] print:max-w-[180px]"
              fgColor="#0F172A"
              bgColor="#FFFFFF"
              level="M"
            />

            <span className="mt-3 inline-block max-w-full truncate rounded-full bg-slate-100 px-3 py-1 font-mono text-[10px] font-medium text-slate-600">
              ID: {qrToken}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="mx-5 border-t border-amber-400/90 print:mx-5" />
        <div className="flex items-center justify-between bg-white px-5 py-3 text-xs font-medium text-slate-700 print:px-5 print:py-2.5">
          <span>Scan via Aplikasi KasWarga</span>
          <span className="font-semibold text-slate-900 tabular-nums">
            {formatPatrolWindowWib(startHour, endHour)}
          </span>
        </div>
      </div>
    </div>
  );
}
