'use client';

import { useState } from 'react';
import { KeyRound } from 'lucide-react';

export default function ChangePinCard() {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage('');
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
      setMessage('PIN/Password berhasil diperbarui.');
      setCurrentPin('');
      setNewPin('');
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setSaving(false);
    }
  }

  return (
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
        {message && (
          <p className="text-xs font-medium text-emerald-700">{message}</p>
        )}
        {error && <p className="text-xs font-medium text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="min-h-[44px] w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? 'Menyimpan...' : 'Simpan PIN Baru'}
        </button>
      </form>
    </section>
  );
}
