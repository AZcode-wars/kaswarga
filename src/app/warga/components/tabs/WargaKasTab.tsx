'use client';

import KasTransparencyCard, {
  type KasEntryItem,
  type KasSummaryData,
} from '@/components/KasTransparencyCard';
import { Skeleton } from '@/components/ui/skeleton';

interface WargaKasTabProps {
  kasSummary: KasSummaryData | null;
  kasEntries: KasEntryItem[];
}

export default function WargaKasTab({
  kasSummary,
  kasEntries,
}: WargaKasTabProps) {
  return (
    <section className="space-y-3">
      <h2 className="text-base font-bold text-slate-950">
        Laporan Transparansi Kas RT
      </h2>
      {kasSummary ? (
        <KasTransparencyCard summary={kasSummary} entries={kasEntries} />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5"
              >
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-6 w-28" />
                <Skeleton className="h-3 w-20" />
              </div>
            ))}
          </div>
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <Skeleton className="h-4 w-36" />
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex items-center justify-between border-t border-slate-100 pt-3"
              >
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-44" />
                  <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-4 w-20" />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
