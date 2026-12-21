'use client';

import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, Copy, Download, RefreshCw } from 'lucide-react';
import CurrencyInput from '@/components/CurrencyInput';
import type { ActiveQrisState } from '../../types';

interface WargaTopupTabProps {
  topupAmount: string;
  setTopupAmount: (v: string) => void;
  creatingQris: boolean;
  qrisErr: string;
  activeQris: ActiveQrisState | null;
  simulatingPay: boolean;
  syncingTopupId: string | null;
  syncFeedback: string;
  copiedQrUrl: boolean;
  qrContainerRef: React.RefObject<HTMLDivElement | null>;
  onCreateQris: (e: React.FormEvent) => void;
  onDownloadQris: () => void;
  onCopySandboxQrUrl: (url: string) => void;
  onSyncTopupStatus: (topupId: string) => void;
  onMockPay: () => void;
  onResetQris: () => void;
}

const PRESET_AMOUNTS = [
  '5000',
  '10000',
  '15000',
  '20000',
  '25000',
  '30000',
  '35000',
  '40000',
  '45000',
  '50000',
];

export default function WargaTopupTab({
  topupAmount,
  setTopupAmount,
  creatingQris,
  qrisErr,
  activeQris,
  simulatingPay,
  syncingTopupId,
  syncFeedback,
  copiedQrUrl,
  qrContainerRef,
  onCreateQris,
  onDownloadQris,
  onCopySandboxQrUrl,
  onSyncTopupStatus,
  onMockPay,
  onResetQris,
}: WargaTopupTabProps) {
  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div>
        <h2 className="text-base font-bold text-slate-950">
          Top-Up Saldo via QRIS
        </h2>
        <p className="text-xs text-slate-600">
          Saldo langsung aktif otomatis setelah pembayaran berhasil.
        </p>
      </div>

      {!activeQris ? (
        <form onSubmit={onCreateQris} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {PRESET_AMOUNTS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTopupAmount(preset)}
                className={`min-h-[44px] rounded-lg border text-xs font-bold tabular-nums transition-colors ${
                  topupAmount === preset
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                Rp {Number(preset).toLocaleString('id-ID')}
              </button>
            ))}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nominal Top-Up (min Rp 1.000)
            </label>
            <CurrencyInput
              value={topupAmount}
              onChange={setTopupAmount}
              placeholder="5.000"
              className="mt-1"
              required
            />
          </div>
          {qrisErr && (
            <p className="text-xs font-medium text-red-700">{qrisErr}</p>
          )}
          <button
            type="submit"
            disabled={creatingQris}
            className="min-h-[48px] w-full rounded-lg bg-slate-900 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            {creatingQris ? 'Membuat QRIS...' : 'Bayar via QRIS'}
          </button>
        </form>
      ) : (
        <div className="space-y-3 text-center">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-600">Nominal Pembayaran</p>
            <p className="text-xl font-extrabold text-slate-950 tabular-nums">
              Rp {activeQris.amount.toLocaleString('id-ID')}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Ref: {activeQris.pgReference} • Status:{' '}
              <strong className="text-slate-800">{activeQris.status}</strong>
            </p>
          </div>

          {activeQris.status === 'PENDING' ? (
            <>
              <div
                ref={qrContainerRef}
                className="flex justify-center rounded-lg border border-slate-200 bg-white p-4"
              >
                {activeQris.qrString ? (
                  <QRCodeSVG value={activeQris.qrString} size={180} />
                ) : activeQris.qrUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeQris.qrUrl}
                    alt="QRIS Pembayaran Midtrans"
                    className="h-[180px] w-[180px] object-contain"
                  />
                ) : (
                  <p className="text-xs text-red-600">QRIS tidak tersedia.</p>
                )}
              </div>
              <p className="text-xs text-slate-600">
                Scan QRIS di atas dengan M-Banking / E-Wallet Anda.
              </p>
              {(activeQris.qrString || activeQris.qrUrl) && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={onDownloadQris}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Unduh QRIS (.png)</span>
                  </button>
                  {activeQris.mode === 'MIDTRANS_SANDBOX' &&
                    activeQris.qrUrl && (
                      <button
                        type="button"
                        onClick={() => onCopySandboxQrUrl(activeQris.qrUrl!)}
                        className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>
                          {copiedQrUrl
                            ? 'URL QR Tersalin!'
                            : 'Salin URL QR Simulator (Sandbox)'}
                        </span>
                      </button>
                    )}
                </div>
              )}
              <button
                type="button"
                disabled={syncingTopupId === activeQris.id}
                onClick={() => onSyncTopupStatus(activeQris.id)}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    syncingTopupId === activeQris.id ? 'animate-spin' : ''
                  }`}
                />
                <span>
                  {syncingTopupId === activeQris.id
                    ? 'Memeriksa status...'
                    : 'Cek Status Pembayaran'}
                </span>
              </button>
              {syncFeedback && (
                <p className="text-xs text-slate-600">{syncFeedback}</p>
              )}
              {activeQris.mode === 'MOCK' && (
                <button
                  type="button"
                  onClick={onMockPay}
                  disabled={simulatingPay}
                  className="min-h-[48px] w-full rounded-lg bg-emerald-600 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                >
                  {simulatingPay
                    ? 'Memproses Webhook...'
                    : 'Simulasikan Bayar Sukses (Mock Mode)'}
                </button>
              )}
            </>
          ) : activeQris.status === 'PAID' ? (
            <div className="flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <span>Pembayaran berhasil! Saldo sudah bertambah.</span>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
              <span>
                Tagihan QRIS sudah kedaluwarsa atau dibatalkan. Silakan buat
                top-up baru.
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onResetQris}
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Buat Top-Up Baru / Tutup
          </button>
        </div>
      )}
    </section>
  );
}
