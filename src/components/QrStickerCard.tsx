'use client';

import { QRCodeSVG } from 'qrcode.react';
import { formatPatrolWindowWib } from '@/lib/patrol-date';

interface QrStickerCardProps {
  houseNumber: string;
  ownerName: string;
  qrToken: string;
  startHour?: number;
  endHour?: number;
}

export default function QrStickerCard({
  houseNumber,
  ownerName,
  qrToken,
  startHour = 22,
  endHour = 4,
}: QrStickerCardProps) {
  return (
    <div className="flex h-full flex-col rounded-2xl border-2 border-dashed border-slate-300 bg-white p-2.5 print:p-3">
      <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs print:shadow-none">
        {/* Header Trust Navy + Garis Emas */}
        <div className="border-b-4 border-amber-500 bg-slate-900 px-5 py-4 text-left text-white print:px-6 print:py-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-400">
            KASWARGA &bull; JIMPITAN RESMI
          </p>
          <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-white print:text-3xl">
            Rumah {houseNumber}
          </h3>
        </div>

        {/* Body QR */}
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-4 print:px-6 print:py-5">
          <div className="w-full max-w-[260px] rounded-xl border border-slate-200 bg-white p-3 shadow-2xs print:max-w-[290px] print:p-4 print:shadow-none">
            <QRCodeSVG
              value={qrToken}
              size={280}
              className="h-auto w-full"
              fgColor="#0F172A"
              bgColor="#FFFFFF"
              level="M"
            />
          </div>
        </div>

        {/* Info Pemilik & Token */}
        <div className="mx-5 border-t border-slate-200 pb-4 pt-3 text-left print:mx-6">
          <p className="text-base font-bold text-slate-950 print:text-lg">
            {ownerName}
          </p>
          <span className="mt-1 inline-block rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-600">
            {qrToken}
          </span>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-[11px] font-medium text-slate-600 print:px-6 print:py-3">
          <span>Scan via Aplikasi KasWarga</span>
          <span className="font-semibold text-slate-900 tabular-nums">
            {formatPatrolWindowWib(startHour, endHour)}
          </span>
        </div>
      </div>
    </div>
  );
}
