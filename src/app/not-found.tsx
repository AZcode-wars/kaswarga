import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <p className="text-3xl font-extrabold text-slate-900">404</p>
        <h1 className="text-lg font-bold text-slate-950">
          Halaman Tidak Ditemukan
        </h1>
        <p className="text-sm text-slate-600">
          Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.
        </p>
        <Link
          href="/"
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Kembali ke Beranda
        </Link>
      </div>
    </main>
  );
}
