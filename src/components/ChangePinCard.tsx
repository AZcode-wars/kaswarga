'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, X } from 'lucide-react';

export default function ChangePinCard() {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setToast('');
    setError('');
    setSaving(true);

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPin, newPin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal mengubah PIN.');
        return;
      }
      setToast('PIN / Password berhasil diperbarui.');
      setCurrentPin('');
      setNewPin('');
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-slate-700" />
          <h2 className="text-sm font-bold text-slate-950">
            Ganti PIN / Password
          </h2>
        </div>
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              PIN / Password Lama
            </label>
            <input
              type="password"
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
              placeholder="Masukkan PIN saat ini"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              PIN / Password Baru (min. 6 karakter)
            </label>
            <input
              type="password"
              minLength={6}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          {error && <p className="text-xs font-medium text-red-700">{error}</p>}
          <button
            type="submit"
            disabled={saving || !currentPin || newPin.length < 6}
            className="min-h-[44px] w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? 'Menyimpan...' : 'Simpan PIN Baru'}
          </button>
        </form>
      </section>

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-950 px-4 py-3 text-xs font-semibold text-emerald-50 shadow-lg"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{toast}</span>
          </div>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setToast('')}
            className="shrink-0 rounded p-1 text-emerald-300 hover:bg-emerald-900"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
