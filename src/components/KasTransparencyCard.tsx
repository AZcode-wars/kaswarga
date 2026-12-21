"use client";

import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ExternalLink,
  Info,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { TonightPatrolData } from "./TonightPatrolCard";
import { formatWibDateTime } from "@/lib/patrol-date";

export interface KasSummaryData {
  uncollected: {
    total: number;
    digitalPg: number;
    cashHand: number;
  };
  availableKas: {
    total: number;
    digitalPg: number;
    withdrawableDigitalPg?: number;
    cashHand: number;
  };
  totals?: {
    inJimpitanPg: number;
    inJimpitanCash: number;
    outExpensePg: number;
    outExpenseCash: number;
    payoutPg: number;
    pendingPayoutPg?: number;
    pgFee?: number;
  };
  tonightPatrol?: TonightPatrolData;
}

export interface KasEntryItem {
  id: string;
  type: "IN_JIMPITAN" | "OUT_EXPENSE" | "PAYOUT_PG" | "PG_FEE";
  sourceBucket: "DIGITAL_PG" | "CASH_HAND";
  amount: number;
  description: string;
  receiptUrl: string | null;
  isPublic?: boolean;
  voidedAt?: string | null;
  voidReason?: string | null;
  recordedByName: string;
  createdAt: string;
}

export default function KasTransparencyCard({
  summary,
  entries,
  onTogglePublic,
  onVoidExpense,
}: {
  summary: KasSummaryData;
  entries: KasEntryItem[];
  onTogglePublic?: (id: string, nextVal: boolean) => void;
  onVoidExpense?: (id: string, description: string) => void;
}) {
  const [showLockInfo, setShowLockInfo] = useState(false);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
        {/* Card 1: Total Jimpitan Seluruhnya */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-4">
          <div className="flex items-center gap-2 text-emerald-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            <p className="text-xs font-bold uppercase tracking-wide">
              Total Jimpitan Seluruhnya
            </p>
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-950 tabular-nums">
            Rp {summary.availableKas.total.toLocaleString("id-ID")}
          </p>
          {((summary.totals?.pgFee ?? 0) > 0 ||
            (summary.totals?.pendingPayoutPg ?? 0) > 0) && (
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-emerald-800 tabular-nums">
              {(summary.totals?.pgFee ?? 0) > 0 && (
                <span>
                  Potongan Biaya MDR Payment Gateaway: Rp{" "}
                  {(summary.totals?.pgFee ?? 0).toLocaleString("id-ID")}
                </span>
              )}
              {(summary.totals?.pendingPayoutPg ?? 0) > 0 && (
                <span>
                  Payout tertahan: Rp{" "}
                  {(summary.totals?.pendingPayoutPg ?? 0).toLocaleString(
                    "id-ID",
                  )}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Card 2: Saldo Terkunci + Ikon Info */}
        <div className="relative rounded-xl border border-amber-200 bg-amber-50/90 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-900">
              <Lock className="h-4 w-4 shrink-0 text-amber-700" />
              <p className="text-xs font-bold uppercase tracking-wide">
                Saldo Terkunci
              </p>
            </div>
            <div className="group relative">
              <button
                type="button"
                aria-label="Keterangan Saldo Terkunci"
                onClick={() => setShowLockInfo((v) => !v)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-amber-800 hover:bg-amber-200/70"
              >
                <Info className="h-4 w-4" />
              </button>
              <div
                className={`absolute right-0 top-8 z-20 w-64 rounded-lg border border-slate-200 bg-slate-900 p-2.5 text-[11px] leading-relaxed text-white shadow-lg ${
                  showLockInfo ? "block" : "hidden group-hover:block"
                }`}
              >
                Saldo Terkunci adalah uang titipan warga yang sudah masuk
                (QRIS/tunai) tetapi belum dipindai petugas ronda. Dana ini belum
                bisa dicairkan atau dibelanjakan sebelum dipindai.
              </div>
            </div>
          </div>
          <p className="mt-1.5 text-xl font-bold text-amber-950 tabular-nums">
            Rp {summary.uncollected.total.toLocaleString("id-ID")}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-amber-900 tabular-nums">
            <span>
              Di PG:{" "}
              <strong>
                Rp {summary.uncollected.digitalPg.toLocaleString("id-ID")}
              </strong>
            </span>
            <span>
              Cash di Bendahara:{" "}
              <strong>
                Rp {summary.uncollected.cashHand.toLocaleString("id-ID")}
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
          <>
            {/* Mobile List */}
            <div className="divide-y divide-slate-100 md:hidden">
              {entries.map((e) => {
                const isIn = e.type === "IN_JIMPITAN";
                const isFee = e.type === "PG_FEE";
                return (
                  <div
                    key={e.id}
                    className="flex items-start justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="flex items-start gap-2">
                      {isIn ? (
                        <ArrowDownLeft className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <ArrowUpRight
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            isFee ? "text-amber-600" : "text-red-600"
                          }`}
                        />
                      )}
                      <div>
                        <p className="font-semibold text-slate-900">
                          {e.description}
                        </p>
                        <p className="text-slate-500">
                          {isFee
                            ? "Biaya MDR PG • "
                            : !isIn && onTogglePublic
                              ? `${e.sourceBucket === "DIGITAL_PG" ? "Digital PG" : "Cash"} • `
                              : ""}
                          {e.recordedByName} • {formatWibDateTime(e.createdAt)}{" "}
                          WIB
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
                        {onTogglePublic &&
                          (e.type === "OUT_EXPENSE" ||
                            e.type === "PAYOUT_PG") &&
                          !e.voidedAt && (
                            <button
                              type="button"
                              onClick={() => onTogglePublic(e.id, !e.isPublic)}
                              className={`mt-1 ml-2 inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-semibold ${
                                e.isPublic
                                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                                  : "border-slate-300 bg-slate-50 text-slate-600"
                              }`}
                            >
                              {e.isPublic
                                ? "Tampil ke Warga"
                                : "Hanya Internal"}
                            </button>
                          )}
                        {onVoidExpense &&
                          e.type === "OUT_EXPENSE" &&
                          !e.voidedAt && (
                            <button
                              type="button"
                              onClick={() => onVoidExpense(e.id, e.description)}
                              className="mt-1 ml-2 inline-flex items-center rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700 hover:bg-red-100"
                            >
                              Batalkan
                            </button>
                          )}
                        {e.voidedAt && (
                          <p className="mt-0.5 text-[10px] font-semibold text-amber-700">
                            Dibatalkan: {e.voidReason || "Koreksi"}
                          </p>
                        )}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-bold tabular-nums ${
                        isIn
                          ? "text-emerald-700"
                          : isFee
                            ? "text-amber-700"
                            : "text-red-700"
                      }`}
                    >
                      {isIn ? "+" : "-"}Rp {e.amount.toLocaleString("id-ID")}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-2.5 pr-3">Waktu (WIB)</th>
                    <th className="px-3 py-2.5">Keterangan &amp; Petugas</th>
                    <th className="px-3 py-2.5">Sumber</th>
                    <th className="px-3 py-2.5 text-right">Nominal</th>
                    <th className="py-2.5 pl-3 text-right">Aksi / Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map((e) => {
                    const isIn = e.type === "IN_JIMPITAN";
                    const isFee = e.type === "PG_FEE";
                    return (
                      <tr key={e.id} className="align-top hover:bg-slate-50/80">
                        <td className="whitespace-nowrap py-3 pr-3 text-slate-500 tabular-nums">
                          {formatWibDateTime(e.createdAt)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-start gap-2">
                            {isIn ? (
                              <ArrowDownLeft className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            ) : (
                              <ArrowUpRight
                                className={`mt-0.5 h-4 w-4 shrink-0 ${
                                  isFee ? "text-amber-600" : "text-red-600"
                                }`}
                              />
                            )}
                            <div>
                              <p className="font-semibold text-slate-900">
                                {e.description}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {e.recordedByName}
                              </p>
                              {e.voidedAt && (
                                <p className="mt-0.5 text-[11px] font-semibold text-amber-700">
                                  Dibatalkan: {e.voidReason || "Koreksi"}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                          {isFee
                            ? "Biaya MDR PG"
                            : e.sourceBucket === "DIGITAL_PG"
                              ? "Digital PG"
                              : "Cash"}
                        </td>
                        <td
                          className={`whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums ${
                            isIn
                              ? "text-emerald-700"
                              : isFee
                                ? "text-amber-700"
                                : "text-red-700"
                          }`}
                        >
                          {isIn ? "+" : "-"}Rp{" "}
                          {e.amount.toLocaleString("id-ID")}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {e.receiptUrl && (
                              <a
                                href={e.receiptUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                              >
                                <span>Nota</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            {onTogglePublic &&
                              (e.type === "OUT_EXPENSE" ||
                                e.type === "PAYOUT_PG") &&
                              !e.voidedAt && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onTogglePublic(e.id, !e.isPublic)
                                  }
                                  className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold ${
                                    e.isPublic
                                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                                      : "border-slate-300 bg-slate-50 text-slate-600"
                                  }`}
                                >
                                  {e.isPublic ? "Publik" : "Internal"}
                                </button>
                              )}
                            {onVoidExpense &&
                              e.type === "OUT_EXPENSE" &&
                              !e.voidedAt && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onVoidExpense(e.id, e.description)
                                  }
                                  className="inline-flex items-center rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                                >
                                  Batalkan
                                </button>
                              )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
