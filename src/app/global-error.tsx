'use client';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="id">
      <body className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-slate-900">
        <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold text-slate-950">
            Gangguan Aplikasi KasWarga
          </h1>
          <p className="text-sm text-slate-600">
            Sistem sedang mengalami gangguan. Silakan tekan tombol di bawah
            untuk memuat ulang.
          </p>
          <button
            type="button"
            onClick={reset}
            className="min-h-[44px] w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Muat Ulang
          </button>
        </div>
      </body>
    </html>
  );
}
