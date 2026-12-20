import Link from 'next/link';

export default function PrivacyPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-10 text-slate-800">
      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h1 className="text-2xl font-bold text-slate-950">
          Kebijakan Privasi KasWarga
        </h1>
        <p className="text-sm text-slate-600">
          Pembaruan terakhir: 20 Desember 2026
        </p>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-bold text-slate-950">1. Data yang Dikumpulkan</h2>
          <p>
            KasWarga menyimpan data dasar operasional RT seperti nama lengkap,
            nomor HP, nomor rumah, riwayat setoran/top-up jimpitan, dan catatan
            kehadiran ronda malam.
          </p>
        </section>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-bold text-slate-950">2. Penggunaan Data</h2>
          <p>
            Data hanya digunakan untuk login aplikasi, pencatatan saldo
            jimpitan, jadwal ronda, dan transparansi kas di lingkungan RT. Data
            warga tidak dijual atau dibagikan kepada pihak ketiga di luar proses
            pembayaran QRIS resmi.
          </p>
        </section>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-bold text-slate-950">3. Keamanan & Hak Warga</h2>
          <p>
            PIN disimpan dalam bentuk terenkripsi (hash), foto nota disimpan
            secara privat hanya untuk pengguna yang login, dan warga dapat
            meminta pembaruan atau penonaktifan data akunnya melalui Bendahara
            RT sesuai prinsip perlindungan data pribadi.
          </p>
        </section>
        <div className="pt-2">
          <Link
            href="/login"
            className="text-sm font-semibold text-slate-900 underline"
          >
            Kembali ke Halaman Masuk
          </Link>
        </div>
      </div>
    </main>
  );
}
