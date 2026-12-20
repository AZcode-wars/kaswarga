import Link from 'next/link';

export default function TermsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-10 text-slate-800">
      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h1 className="text-2xl font-bold text-slate-950">
          Syarat & Ketentuan KasWarga
        </h1>
        <p className="text-sm text-slate-600">
          Pembaruan terakhir: 20 Desember 2026
        </p>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-bold text-slate-950">1. Fungsi Aplikasi</h2>
          <p>
            KasWarga adalah alat bantu pencatatan iuran jimpitan dan jadwal
            ronda lingkungan RT. Satu rumah dapat memiliki beberapa akun anggota
            keluarga untuk memudahkan pengelolaan saldo.
          </p>
        </section>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-bold text-slate-950">
            2. Pembayaran QRIS & Biaya Layanan
          </h2>
          <p>
            Top-up QRIS diproses melalui penyedia pembayaran resmi. Saldo warga
            bertambah penuh sesuai nominal yang dibayarkan, dan potongan biaya
            layanan QRIS dicatat sebagai beban kas RT.
          </p>
        </section>
        <section className="space-y-2 text-sm leading-relaxed">
          <h2 className="font-bold text-slate-950">3. Tanggung Jawab Pengurus</h2>
          <p>
            Kebenaran penggunaan kas, pencairan dana, serta koreksi salah input
            menjadi tanggung jawab pengurus/bendahara RT yang ditunjuk bersama
            warga.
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
