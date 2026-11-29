'use client';

import {
  ArrowDownLeft,
  ArrowUpRight,
  ExternalLink,
  Lock,
  ShieldCheck,
} from 'lucide-react';

export interface KasSummaryData {
  uncollected: {
    total: number;
    digitalPg: number;
    cashHand: number;
  };
  availableKas: {
    total: number;
    digitalPg: number;
    cashHand: number;
  };
}

export interface KasEntryItem {
  id: string;
  type: 'IN_JIMPITAN' | 'OUT_EXPENSE' | 'PAYOUT_PG';
  sourceBucket: 'DIGITAL_PG' | 'CASH_HAND';
  amount: number;
  description: string;
  receiptUrl: string | null;
  recordedByName: string;
  createdAt: string;
}

export default function KasTransparencyCard({
  summary,
  entries,
}: {
  summary: KasSummaryData;
  entries: KasEntryItem[];
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-4">
          <div className="flex items-center gap-2 text-emerald-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            <p className="text-xs font-bold uppercase tracking-wide">
              Kas RT Sah (Siap Pakai)
            </p>
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-950 tabular-nums">
            Rp {summary.availableKas.total.toLocaleString('id-ID')}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-emerald-900 tabular-nums">
            <span>
              Digital PG:{' '}
              <strong>
                Rp {summary.availableKas.digitalPg.toLocaleString('id-ID')}
              </strong>
            </span>
            <span>
              Cash Bendahara:{' '}
              <strong>
                Rp {summary.availableKas.cashHand.toLocaleString('id-ID')}
              </strong>
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-4">
          <div className="flex items-center gap-2 text-amber-900">
            <Lock className="h-4 w-4 shrink-0 text-amber-700" />
            <p className="text-xs font-bold uppercase tracking-wide">
              Titipan Warga Mengendap (Terkunci)
            </p>
          </div>
          <p className="mt-1.5 text-xl font-bold text-amber-950 tabular-nums">
            Rp {summary.uncollected.total.toLocaleString('id-ID')}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-amber-900 tabular-nums">
            <span>
              Di PG:{' '}
              <strong>
                Rp {summary.uncollected.digitalPg.toLocaleString('id-ID')}
              </strong>
            </span>
            <span>
              Cash di Bendahara:{' '}
              <strong>
                Rp {summary.uncollected.cashHand.toLocaleString('id-ID')}
              </strong>
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-bold text-slate-950">
          Mutasi Buku Kas ({entries.length})
        </h3>
        {entries.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada mutasi kas.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {entries.map((e) => {
              const isIn = e.type === 'IN_JIMPITAN';
              return (
                <div
                  key={e.id}
                  className="flex items-start justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="flex items-start gap-2">
                    {isIn ? (
                      <ArrowDownLeft className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    )}
                    <div>
                      <p className="font-semibold text-slate-900">
                        {e.description}
                      </p>
                      <p className="text-slate-500">
                        {e.sourceBucket === 'DIGITAL_PG' ? 'Digital PG' : 'Cash'}{' '}
                        • {e.recordedByName} •{' '}
                        {new Date(e.createdAt).toLocaleString('id-ID')}
                      </p>
                      {e.receiptUrl && (
                        <a
                          href={e.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 font-semibold text-blue-700 underline hover:text-blue-900"
                        >
                          <span>Lihat Foto Nota</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-bold tabular-nums ${
                      isIn ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {isIn ? '+' : '-'}Rp {e.amount.toLocaleString('id-ID')}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
