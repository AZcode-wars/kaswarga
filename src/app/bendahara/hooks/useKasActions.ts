'use client';

import { useState } from 'react';
import type { UploadStatus } from '@/components/ReceiptDropzone';
import type { VoidTarget } from '../types';

interface UseKasActionsDeps {
  kasPage: number;
  setError: (msg: string) => void;
  setToast: (msg: string) => void;
  loadHouses: () => Promise<void>;
  loadTopups: () => Promise<void>;
  loadKas: (page?: number) => Promise<void>;
}

export function useKasActions({
  kasPage,
  setError,
  setToast,
  loadHouses,
  loadTopups,
  loadKas,
}: UseKasActionsDeps) {
  const [syncingTopupId, setSyncingTopupId] = useState<string | null>(null);

  // Modal Batalkan / Koreksi (pengeluaran atau setoran tunai)
  const [voidTarget, setVoidTarget] = useState<VoidTarget | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [submittingVoid, setSubmittingVoid] = useState(false);

  // Payout PG & Pengeluaran
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutBankName, setPayoutBankName] = useState('BRI');
  const [payoutAccountNumber, setPayoutAccountNumber] = useState('');
  const [payoutAccountHolder, setPayoutAccountHolder] = useState('Kas RT 01');
  const [settlingPayoutId, setSettlingPayoutId] = useState<string | null>(null);
  const [settleProofFile, setSettleProofFile] = useState<File | null>(null);
  const [failingPayoutId, setFailingPayoutId] = useState<string | null>(null);
  const [failReason, setFailReason] = useState('');
  const [updatingPayout, setUpdatingPayout] = useState(false);

  const [expenseSource, setExpenseSource] = useState<'CASH_HAND' | 'DIGITAL_PG'>(
    'CASH_HAND'
  );
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');
  const [expenseFile, setExpenseFile] = useState<File | null>(null);
  const [expenseIsPublic, setExpenseIsPublic] = useState(false);
  const [expenseUploadStatus, setExpenseUploadStatus] =
    useState<UploadStatus>('idle');

  async function handleSyncAdminTopup(id: string) {
    setSyncingTopupId(id);
    setError('');
    try {
      const res = await fetch(`/api/topup/${id}/sync`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memeriksa status top-up.');
        return;
      }
      setToast(`Status top-up diperiksa: ${data.result?.newStatus ?? 'OK'}.`);
      await Promise.all([loadTopups(), loadHouses(), loadKas()]);
    } finally {
      setSyncingTopupId(null);
    }
  }

  async function handleConfirmVoid() {
    if (!voidTarget || voidReason.trim().length < 3) return;
    setSubmittingVoid(true);
    setError('');
    try {
      const url =
        voidTarget.kind === 'expense'
          ? `/api/kas/${voidTarget.id}/void`
          : `/api/topup/${voidTarget.id}/void`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: voidReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal membatalkan transaksi.');
        return;
      }
      setToast(
        voidTarget.kind === 'expense'
          ? 'Pengeluaran dibatalkan dan saldo dikembalikan lewat catatan koreksi.'
          : 'Setoran tunai berhasil dibatalkan.'
      );
      setVoidTarget(null);
      setVoidReason('');
      await Promise.all([loadKas(), loadTopups(), loadHouses()]);
    } finally {
      setSubmittingVoid(false);
    }
  }

  async function handleToggleLedgerPublic(id: string, isPublic: boolean) {
    setError('');
    const res = await fetch(`/api/kas/${id}/visibility`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPublic }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || 'Gagal mengubah visibilitas catatan kas.');
      return;
    }
    await loadKas(kasPage);
  }

  async function handlePayoutPg(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/kas/payout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: payoutAmount,
        bankName: payoutBankName,
        accountNumber: payoutAccountNumber,
        accountHolder: payoutAccountHolder,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Pengajuan payout gagal.');
      return;
    }
    setToast(
      `Pengajuan payout Rp ${Number(payoutAmount).toLocaleString('id-ID')} (status REQUESTED) berhasil dibuat.`
    );
    setPayoutAmount('');
    await loadKas();
  }

  async function handleTransitionPayout(
    id: string,
    status: 'PROCESSING' | 'SETTLED' | 'FAILED',
    opts?: { proof?: File | null; failureReason?: string }
  ) {
    setError('');
    setUpdatingPayout(true);
    try {
      let res: Response;
      if (status === 'SETTLED' && opts?.proof) {
        const fd = new FormData();
        fd.append('status', status);
        fd.append('proof', opts.proof);
        res = await fetch(`/api/kas/payout/${id}`, {
          method: 'PATCH',
          body: fd,
        });
      } else {
        res = await fetch(`/api/kas/payout/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status,
            ...(opts?.failureReason ? { failureReason: opts.failureReason } : {}),
          }),
        });
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memperbarui status payout.');
        return;
      }
      setToast(`Status payout berhasil diperbarui menjadi ${status}.`);
      setSettlingPayoutId(null);
      setSettleProofFile(null);
      setFailingPayoutId(null);
      setFailReason('');
      await loadKas();
    } finally {
      setUpdatingPayout(false);
    }
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const formData = new FormData();
    formData.append('sourceBucket', expenseSource);
    formData.append('amount', expenseAmount);
    formData.append('description', expenseDesc);
    formData.append('isPublic', String(expenseIsPublic));
    if (expenseFile) {
      formData.append('receipt', expenseFile);
    }

    setExpenseUploadStatus('uploading');
    const res = await fetch('/api/kas/expense', {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      setExpenseUploadStatus('idle');
      setError(data.error || 'Gagal mencatat pengeluaran.');
      return;
    }
    setExpenseUploadStatus('success');
    setToast(
      `Pengeluaran Rp ${Number(expenseAmount).toLocaleString('id-ID')} berhasil dicatat.`
    );
    setExpenseAmount('');
    setExpenseDesc('');
    setExpenseFile(null);
    await loadKas();
    setTimeout(() => setExpenseUploadStatus('idle'), 2200);
  }

  return {
    syncingTopupId,
    voidTarget,
    setVoidTarget,
    voidReason,
    setVoidReason,
    submittingVoid,
    payoutAmount,
    setPayoutAmount,
    payoutBankName,
    setPayoutBankName,
    payoutAccountNumber,
    setPayoutAccountNumber,
    payoutAccountHolder,
    setPayoutAccountHolder,
    settlingPayoutId,
    setSettlingPayoutId,
    settleProofFile,
    setSettleProofFile,
    failingPayoutId,
    setFailingPayoutId,
    failReason,
    setFailReason,
    updatingPayout,
    expenseSource,
    setExpenseSource,
    expenseAmount,
    setExpenseAmount,
    expenseDesc,
    setExpenseDesc,
    expenseFile,
    setExpenseFile,
    expenseIsPublic,
    setExpenseIsPublic,
    expenseUploadStatus,
    handleSyncAdminTopup,
    handleConfirmVoid,
    handleToggleLedgerPublic,
    handlePayoutPg,
    handleTransitionPayout,
    handleAddExpense,
  };
}
