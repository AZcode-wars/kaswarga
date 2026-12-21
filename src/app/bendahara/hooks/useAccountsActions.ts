'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ManagedUser, ResetPinTarget } from '../types';

interface UseAccountsActionsDeps {
  setError: (msg: string) => void;
  setToast: (msg: string) => void;
  loadHouses: () => Promise<void>;
  loadSchedules: () => Promise<void>;
  loadUsers: () => Promise<void>;
}

export function useAccountsActions({
  setError,
  setToast,
  loadHouses,
  loadSchedules,
  loadUsers,
}: UseAccountsActionsDeps) {
  const router = useRouter();

  // Form tambah rumah
  const [houseNumber, setHouseNumber] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');

  // Form buat akun baru
  const [newUserName, setNewUserName] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserRole, setNewUserRole] = useState<'WARGA' | 'BENDAHARA'>(
    'WARGA'
  );
  const [newUserHouseId, setNewUserHouseId] = useState('');
  const [newUserPin, setNewUserPin] = useState('123456');

  // Edit akun
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');
  const [editUserRole, setEditUserRole] = useState<'WARGA' | 'BENDAHARA'>(
    'WARGA'
  );
  const [editUserHouseId, setEditUserHouseId] = useState('');
  const [savingUser, setSavingUser] = useState(false);

  // Reset PIN
  const [resetPinTarget, setResetPinTarget] = useState<ResetPinTarget | null>(
    null
  );
  const [resettingPin, setResettingPin] = useState(false);

  function openEditUser(u: ManagedUser) {
    setEditingUser(u);
    setEditUserName(u.name);
    setEditUserPhone(u.phone);
    setEditUserRole(u.role);
    setEditUserHouseId(u.houseId ?? '');
  }

  async function handleAddHouse(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/houses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ houseNumber, ownerName, phone }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Gagal menambah rumah.');
      return;
    }
    setToast(`Rumah ${data.house.houseNumber} berhasil ditambahkan.`);
    setHouseNumber('');
    setOwnerName('');
    setPhone('');
    await loadHouses();
    await loadSchedules();
    await loadUsers();
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newUserName,
        phone: newUserPhone,
        role: newUserRole,
        houseId: newUserRole === 'WARGA' ? newUserHouseId : null,
        pin: newUserPin,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Gagal membuat akun baru.');
      return;
    }
    setToast(`Akun ${data.user.name} (${data.user.role}) berhasil dibuat.`);
    setNewUserName('');
    setNewUserPhone('');
    setNewUserPin('123456');
    await loadHouses();
    await loadSchedules();
    await loadUsers();
  }

  async function handleSaveEditUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setSavingUser(true);
    setError('');
    try {
      const res = await fetch(`/api/users/${editingUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editUserName,
          phone: editUserPhone,
          role: editUserRole,
          houseId:
            editUserRole === 'WARGA'
              ? editUserHouseId || null
              : editUserHouseId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memperbarui akun.');
        return;
      }
      setToast(`Akun ${data.user.name} berhasil diperbarui.`);
      setEditingUser(null);
      await Promise.all([loadUsers(), loadHouses(), loadSchedules()]);
      router.refresh();
    } finally {
      setSavingUser(false);
    }
  }

  async function handleToggleUserActive(u: ManagedUser) {
    setError('');
    const res = await fetch(`/api/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Gagal mengubah status akun.');
      return;
    }
    setToast(
      u.isActive
        ? `Akun ${u.name} dinonaktifkan.`
        : `Akun ${u.name} diaktifkan kembali.`
    );
    await loadUsers();
  }

  async function confirmResetUserPin() {
    if (!resetPinTarget) return;
    setError('');
    setResettingPin(true);
    try {
      const res = await fetch(`/api/users/${resetPinTarget.id}/reset-pin`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal mereset PIN.');
        return;
      }
      setToast(
        `PIN ${resetPinTarget.name} berhasil direset ke ${data.resetPin}.`
      );
      setResetPinTarget(null);
    } finally {
      setResettingPin(false);
    }
  }

  return {
    houseNumber,
    setHouseNumber,
    ownerName,
    setOwnerName,
    phone,
    setPhone,
    newUserName,
    setNewUserName,
    newUserPhone,
    setNewUserPhone,
    newUserRole,
    setNewUserRole,
    newUserHouseId,
    setNewUserHouseId,
    newUserPin,
    setNewUserPin,
    editingUser,
    setEditingUser,
    editUserName,
    setEditUserName,
    editUserPhone,
    setEditUserPhone,
    editUserRole,
    setEditUserRole,
    editUserHouseId,
    setEditUserHouseId,
    savingUser,
    resetPinTarget,
    setResetPinTarget,
    resettingPin,
    openEditUser,
    handleAddHouse,
    handleCreateUser,
    handleSaveEditUser,
    handleToggleUserActive,
    confirmResetUserPin,
  };
}
