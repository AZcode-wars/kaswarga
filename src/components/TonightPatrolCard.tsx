'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Moon,
  Users,
} from 'lucide-react';

export interface TonightPatrolData {
  amount: number;
  scannedHouses: number;
  dayName: string;
  patrolDate: string;
  scheduledUsers: {
    id: string;
    name: string;
    houseNumber: string | null;
  }[];
  scannedLogs: {
    id: string;
    houseNumber: string;
    ownerName: string;
    amountCollected: number;
    scannedAt: string;
    notes: string | null;
    patrolUserName: string;
  }[];
}

export default function TonightPatrolCard({
  data,
}: {
  data: TonightPatrolData;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900 text-white shadow-xs">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full p-4 text-left transition-colors hover:bg-slate-800/70"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-slate-200">
            <Moon className="h-4 w-4 shrink-0 text-amber-400" />
            <p className="text-xs font-bold uppercase tracking-wide">
              Total Jimpitan {data.dayName} Malam
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300 tabular-nums">
              {data.scannedHouses} rumah
            </span>
            {expanded ? (
              <ChevronUp className="h-4 w-4 text-slate-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-slate-400" />
            )}
          </div>
        </div>
        <p className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
          Rp {data.amount.toLocaleString('id-ID')}
        </p>
        <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
          Siklus {data.patrolDate} • Ketuk untuk lihat rincian ronda
        </p>
      </button>

      {expanded && (
        <div className="space-y-4 border-t border-slate-800 bg-slate-950/60 p-4 text-xs">
          {/* Anggota Ronda Malam Ini */}
          <div>
            <div className="flex items-center gap-1.5 font-bold text-slate-200">
              <Users className="h-3.5 w-3.5 text-amber-400" />
              <span>
                Petugas Ronda ({data.scheduledUsers.length} orang)
              </span>
            </div>
            {data.scheduledUsers.length === 0 ? (
              <p className="mt-1 text-slate-400">
                Belum ada warga terjadwal untuk hari {data.dayName}.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {data.scheduledUsers.map((u) => (
                  <span
                    key={u.id}
                    className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200"
                  >
                    {u.name}
                    {u.houseNumber ? ` (${u.houseNumber})` : ''}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Rumah yang Sudah Dironda */}
          <div>
            <div className="flex items-center gap-1.5 font-bold text-slate-200">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>
                Rumah Sudah Dironda ({data.scannedLogs.length})
              </span>
            </div>
            {data.scannedLogs.length === 0 ? (
              <p className="mt-1 text-slate-400">
                Belum ada rumah yang dipindai pada siklus malam ini.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-slate-800 rounded-lg border border-slate-800 bg-slate-900/70">
                {data.scannedLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-2 p-2.5"
                  >
                    <div>
                      <p className="font-semibold text-white">
                        {log.houseNumber} — {log.ownerName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        {new Date(log.scannedAt).toLocaleString('id-ID')} •{' '}
                        {log.patrolUserName}
                      </p>
                      {log.notes && (
                        <p className="mt-1 rounded bg-slate-800 px-2 py-0.5 text-[11px] text-amber-200">
                          Catatan: {log.notes}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 font-bold text-emerald-400 tabular-nums">
                      Rp {log.amountCollected.toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
