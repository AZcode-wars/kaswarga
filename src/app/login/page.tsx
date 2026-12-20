'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, Eye, EyeOff, Lock, Phone, ShieldCheck } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => {
    fetch('/api/auth/setup')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.needsSetup) setNeedsSetup(true);
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login gagal.');
        return;
      }

      if (data.user.role === 'BENDAHARA') {
        router.push('/bendahara');
      } else {
        router.push('/warga');
      }
      router.refresh();
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center bg-slate-50 px-4 py-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-950">
              KasWarga
            </h1>
            <p className="text-xs font-medium text-slate-600">
              Sistem Jimpitan Digital &amp; Buku Kas RT
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="phone"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
            >
              Nomor HP
            </label>
            <div className="relative mt-1.5">
              <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-base text-slate-950 transition-colors focus:border-slate-900"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
            >
              PIN / Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="password"
                type={showPin ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan PIN 6 digit"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-11 text-base text-slate-950 transition-colors focus:border-slate-900"
                required
              />
              <button
                type="button"
                aria-label={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
                onClick={() => setShowPin((v) => !v)}
                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
              >
                {showPin ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="min-h-[48px] w-full rounded-lg bg-slate-900 px-4 py-3 text-base font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? 'Memproses...' : 'Masuk ke KasWarga'}
          </button>
        </form>

        {needsSetup && (
          <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
            <p className="font-bold">Setup Awal Dibutuhkan</p>
            <p className="mt-0.5 text-emerald-800">
              Belum ada akun Bendahara terdaftar di database.
            </p>
            <Link
              href="/setup"
              className="mt-2.5 flex min-h-[40px] w-full items-center justify-center rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Buat Akun Bendahara Pertama
            </Link>
          </div>
        )}

        {process.env.NODE_ENV !== 'production' && (
          <details className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <summary className="cursor-pointer font-semibold text-slate-800">
              Akun Uji Coba (PIN: 123456)
            </summary>
            <div className="mt-2 space-y-1 font-mono text-[11px] text-slate-700">
              <p>Bendahara : 081111111111</p>
              <p>Warga A-01: 081200000001</p>
            </div>
          </details>
        )}
        <div className="mt-5 flex justify-center gap-3 text-[11px] text-slate-500">
          <Link href="/privacy" className="hover:text-slate-800 hover:underline">
            Kebijakan Privasi
          </Link>
          <span>•</span>
          <Link href="/terms" className="hover:text-slate-800 hover:underline">
            Syarat & Ketentuan
          </Link>
        </div>
      </div>
    </main>
  );
}
