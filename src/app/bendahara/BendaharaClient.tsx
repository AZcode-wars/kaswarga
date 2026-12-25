'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  Home,
  Printer,
  Settings,
  Users,
} from 'lucide-react';
import { unsubscribeCurrentDevicePush } from '@/components/PushNotificationCard';
import SuccessToast from '@/components/SuccessToast';
import {
  clearCachedPatrolSession,
  writeCachedPatrolSession,
} from '@/app/ronda/lib/patrol-offline';
import { useBendaharaData } from './hooks/useBendaharaData';
import { useHousesActions } from './hooks/useHousesActions';
import { useSchedulesActions } from './hooks/useSchedulesActions';
import { useKasActions } from './hooks/useKasActions';
import { useAccountsActions } from './hooks/useAccountsActions';
import {
  BendaharaBottomNav,
  BendaharaHeaders,
  BendaharaMobileQuickCards,
  BendaharaSidebar,
  type BendaharaNavItem,
} from './components/BendaharaNav';
import HousesTab from './components/tabs/HousesTab';
import SchedulesTab from './components/tabs/SchedulesTab';
import PrintQrTab from './components/tabs/PrintQrTab';
import KasTab from './components/tabs/KasTab';
import AccountsTab from './components/tabs/AccountsTab';
import SettingsTab from './components/tabs/SettingsTab';
import {
  EditUserModal,
  ResetPinModal,
  VoidTransactionModal,
} from './components/modals/BendaharaModals';
import ScheduleConfirmModals from './components/modals/ScheduleConfirmModals';
import type { TabKey } from './types';

export default function BendaharaClient({
  userName,
  canPatrolToday = false,
  scheduledDays,
  hasHouse = false,
  isProduction = false,
}: {
  userName: string;
  canPatrolToday?: boolean;
  scheduledDays?: number[];
  hasHouse?: boolean;
  isProduction?: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>('houses');

  useEffect(() => {
    const days =
      Array.isArray(scheduledDays) && scheduledDays.length > 0
        ? scheduledDays
        : canPatrolToday
          ? [0, 1, 2, 3, 4, 5, 6]
          : [];
    writeCachedPatrolSession({
      userName,
      hasHouse,
      scheduledDays: days,
      cachedAt: new Date().toISOString(),
    });
  }, [canPatrolToday, hasHouse, scheduledDays, userName]);

  const data = useBendaharaData();

  const housesCtrl = useHousesActions({
    setError: data.setError,
    setToast: data.setToast,
    loadHouses: data.loadHouses,
  });

  const schedulesCtrl = useSchedulesActions({
    schedules: data.schedules,
    patrolStartHour: data.patrolStartHour,
    patrolEndHour: data.patrolEndHour,
    setError: data.setError,
    setToast: data.setToast,
    loadSchedules: data.loadSchedules,
  });

  const kasCtrl = useKasActions({
    kasPage: data.kasPage,
    setError: data.setError,
    setToast: data.setToast,
    loadHouses: data.loadHouses,
    loadTopups: data.loadTopups,
    loadKas: data.loadKas,
  });

  const accountsCtrl = useAccountsActions({
    setError: data.setError,
    setToast: data.setToast,
    loadHouses: data.loadHouses,
    loadSchedules: data.loadSchedules,
    loadUsers: data.loadUsers,
  });

  async function handleLogout() {
    clearCachedPatrolSession();
    await unsubscribeCurrentDevicePush();
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const navItems: BendaharaNavItem[] = [
    {
      key: 'houses',
      label: 'Beranda',
      title: 'Beranda & Daftar Rumah',
      icon: Home,
      onSelect: () => {
        housesCtrl.setSelectedHouseId(null);
        void data.loadHouses();
        void data.loadKas();
      },
    },
    {
      key: 'accounts',
      label: 'Akun',
      title: 'Manajemen Akun & PIN',
      icon: Users,
    },
    {
      key: 'schedules',
      label: 'Jadwal',
      title: 'Jadwal Ronda Mingguan',
      icon: CalendarDays,
      onSelect: () => data.loadSchedules(),
    },
    {
      key: 'print',
      label: 'Cetak QR',
      title: 'Cetak Stiker QR Rumah',
      icon: Printer,
    },
    {
      key: 'kas',
      label: 'Buku Kas',
      title: 'Buku Kas & Pengeluaran',
      icon: BookOpen,
      onSelect: () => data.loadKas(),
    },
    {
      key: 'settings',
      label: 'Pengaturan',
      title: 'Pengaturan Notifikasi & PIN',
      icon: Settings,
      desktopOnly: true,
    },
  ];

  const activeNav = navItems.find((item) => item.key === tab) ?? navItems[0];

  function handleSelectTab(item: BendaharaNavItem) {
    setTab(item.key);
    item.onSelect?.();
  }

  return (
    <div className="min-h-screen w-full bg-slate-50 print:bg-white">
      <BendaharaSidebar
        navItems={navItems}
        activeTab={tab}
        userName={userName}
        onSelectTab={handleSelectTab}
        onLogout={handleLogout}
      />

      <div className="mx-auto min-h-screen w-full max-w-md pb-24 md:max-w-none md:pl-64 md:pb-8 print:max-w-none print:pl-0 print:pb-0">
        <BendaharaHeaders
          activeTitle={activeNav.title}
          userName={userName}
          canPatrolToday={canPatrolToday}
          hasHouse={hasHouse}
          isProduction={isProduction}
          onLogout={handleLogout}
        />

        <main className="space-y-4 p-4 md:mx-auto md:max-w-7xl md:px-8 md:py-6 lg:px-10 lg:py-8 print:max-w-none print:p-0">
          <BendaharaMobileQuickCards
            canPatrolToday={canPatrolToday}
            hasHouse={hasHouse}
            isProduction={isProduction}
          />

          {data.error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-900 print:hidden"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{data.error}</span>
            </div>
          )}

          {tab === 'houses' && (
            <HousesTab
              houses={data.houses}
              loadingHouses={data.loadingHouses}
              loadingKas={data.loadingKas}
              kasSummary={data.kasSummary}
              selectedHouseId={housesCtrl.selectedHouseId}
              setSelectedHouseId={housesCtrl.setSelectedHouseId}
              houseSearch={housesCtrl.houseSearch}
              setHouseSearch={housesCtrl.setHouseSearch}
              houseStatusFilter={housesCtrl.houseStatusFilter}
              setHouseStatusFilter={housesCtrl.setHouseStatusFilter}
              editHouseNumber={housesCtrl.editHouseNumber}
              setEditHouseNumber={housesCtrl.setEditHouseNumber}
              editOwnerName={housesCtrl.editOwnerName}
              setEditOwnerName={housesCtrl.setEditOwnerName}
              editDailyRate={housesCtrl.editDailyRate}
              savingHouse={housesCtrl.savingHouse}
              cashAmount={housesCtrl.cashAmount}
              setCashAmount={housesCtrl.setCashAmount}
              onSelectHouse={housesCtrl.selectHouse}
              onUpdateHouse={housesCtrl.handleUpdateHouse}
              onRegenerateQr={housesCtrl.handleRegenerateQr}
              onToggleHouseActive={housesCtrl.handleToggleHouseActive}
              onResetPin={accountsCtrl.setResetPinTarget}
              onCashTopup={housesCtrl.handleCashTopup}
            />
          )}

          {tab === 'schedules' && (
            <SchedulesTab
              schedules={data.schedules}
              patrolUsers={data.patrolUsers}
              loadingSchedules={data.loadingSchedules}
              patrolStartHour={data.patrolStartHour}
              setPatrolStartHour={data.setPatrolStartHour}
              patrolEndHour={data.patrolEndHour}
              setPatrolEndHour={data.setPatrolEndHour}
              savingHours={schedulesCtrl.savingHours}
              showPatrolHoursInfo={schedulesCtrl.showPatrolHoursInfo}
              setShowPatrolHoursInfo={schedulesCtrl.setShowPatrolHoursInfo}
              showScheduleInfo={schedulesCtrl.showScheduleInfo}
              setShowScheduleInfo={schedulesCtrl.setShowScheduleInfo}
              scheduleDay={schedulesCtrl.scheduleDay}
              setScheduleDay={schedulesCtrl.setScheduleDay}
              scheduleUserIds={schedulesCtrl.scheduleUserIds}
              addingSchedule={schedulesCtrl.addingSchedule}
              deletingScheduleId={schedulesCtrl.deletingScheduleId}
              onSavePatrolHours={schedulesCtrl.handleSavePatrolHours}
              onAddSchedule={schedulesCtrl.handleAddSchedule}
              onToggleScheduleUser={schedulesCtrl.toggleScheduleUser}
              onRequestDeleteSchedule={schedulesCtrl.setDeleteScheduleTarget}
            />
          )}

          {tab === 'print' && (
            <PrintQrTab
              houses={data.houses}
              loadingHouses={data.loadingHouses}
              patrolStartHour={data.patrolStartHour}
              patrolEndHour={data.patrolEndHour}
            />
          )}

          {tab === 'kas' && (
            <KasTab
              loadingKas={data.loadingKas}
              kasSummary={data.kasSummary}
              kasEntries={data.kasEntries}
              kasPage={data.kasPage}
              kasTotalPages={data.kasTotalPages}
              allTopups={data.allTopups}
              topupStatusFilter={data.topupStatusFilter}
              syncingTopupId={kasCtrl.syncingTopupId}
              payouts={data.payouts}
              payoutAmount={kasCtrl.payoutAmount}
              setPayoutAmount={kasCtrl.setPayoutAmount}
              payoutBankName={kasCtrl.payoutBankName}
              setPayoutBankName={kasCtrl.setPayoutBankName}
              payoutAccountNumber={kasCtrl.payoutAccountNumber}
              setPayoutAccountNumber={kasCtrl.setPayoutAccountNumber}
              payoutAccountHolder={kasCtrl.payoutAccountHolder}
              setPayoutAccountHolder={kasCtrl.setPayoutAccountHolder}
              settlingPayoutId={kasCtrl.settlingPayoutId}
              setSettlingPayoutId={kasCtrl.setSettlingPayoutId}
              settleProofFile={kasCtrl.settleProofFile}
              setSettleProofFile={kasCtrl.setSettleProofFile}
              failingPayoutId={kasCtrl.failingPayoutId}
              setFailingPayoutId={kasCtrl.setFailingPayoutId}
              failReason={kasCtrl.failReason}
              setFailReason={kasCtrl.setFailReason}
              updatingPayout={kasCtrl.updatingPayout}
              expenseSource={kasCtrl.expenseSource}
              setExpenseSource={kasCtrl.setExpenseSource}
              expenseAmount={kasCtrl.expenseAmount}
              setExpenseAmount={kasCtrl.setExpenseAmount}
              expenseDesc={kasCtrl.expenseDesc}
              setExpenseDesc={kasCtrl.setExpenseDesc}
              expenseFile={kasCtrl.expenseFile}
              setExpenseFile={kasCtrl.setExpenseFile}
              expenseIsPublic={kasCtrl.expenseIsPublic}
              setExpenseIsPublic={kasCtrl.setExpenseIsPublic}
              expenseUploadStatus={kasCtrl.expenseUploadStatus}
              onLoadKasPage={(page) => void data.loadKas(page)}
              onToggleLedgerPublic={kasCtrl.handleToggleLedgerPublic}
              onOpenVoid={(target) => {
                kasCtrl.setVoidTarget(target);
                kasCtrl.setVoidReason('');
              }}
              onTopupFilterChange={(val) => {
                data.setTopupStatusFilter(val);
                void data.loadTopups(val);
              }}
              onSyncTopup={kasCtrl.handleSyncAdminTopup}
              onPayoutPg={kasCtrl.handlePayoutPg}
              onTransitionPayout={kasCtrl.handleTransitionPayout}
              onAddExpense={kasCtrl.handleAddExpense}
            />
          )}

          {tab === 'accounts' && (
            <AccountsTab
              houses={data.houses}
              allUsers={data.allUsers}
              houseNumber={accountsCtrl.houseNumber}
              setHouseNumber={accountsCtrl.setHouseNumber}
              ownerName={accountsCtrl.ownerName}
              setOwnerName={accountsCtrl.setOwnerName}
              phone={accountsCtrl.phone}
              setPhone={accountsCtrl.setPhone}
              newUserName={accountsCtrl.newUserName}
              setNewUserName={accountsCtrl.setNewUserName}
              newUserPhone={accountsCtrl.newUserPhone}
              setNewUserPhone={accountsCtrl.setNewUserPhone}
              newUserRole={accountsCtrl.newUserRole}
              setNewUserRole={accountsCtrl.setNewUserRole}
              newUserHouseId={accountsCtrl.newUserHouseId}
              setNewUserHouseId={accountsCtrl.setNewUserHouseId}
              newUserPin={accountsCtrl.newUserPin}
              setNewUserPin={accountsCtrl.setNewUserPin}
              onAddHouse={accountsCtrl.handleAddHouse}
              onCreateUser={accountsCtrl.handleCreateUser}
              onReloadUsers={() => void data.loadUsers()}
              onEditUser={accountsCtrl.openEditUser}
              onResetPin={accountsCtrl.setResetPinTarget}
              onToggleUserActive={accountsCtrl.handleToggleUserActive}
            />
          )}

          {tab === 'settings' && <SettingsTab />}
        </main>

        <EditUserModal
          editingUser={accountsCtrl.editingUser}
          houses={data.houses}
          editUserName={accountsCtrl.editUserName}
          setEditUserName={accountsCtrl.setEditUserName}
          editUserPhone={accountsCtrl.editUserPhone}
          setEditUserPhone={accountsCtrl.setEditUserPhone}
          editUserRole={accountsCtrl.editUserRole}
          setEditUserRole={accountsCtrl.setEditUserRole}
          editUserHouseId={accountsCtrl.editUserHouseId}
          setEditUserHouseId={accountsCtrl.setEditUserHouseId}
          savingUser={accountsCtrl.savingUser}
          onClose={() => accountsCtrl.setEditingUser(null)}
          onSubmit={accountsCtrl.handleSaveEditUser}
        />

        <VoidTransactionModal
          voidTarget={kasCtrl.voidTarget}
          voidReason={kasCtrl.voidReason}
          setVoidReason={kasCtrl.setVoidReason}
          submittingVoid={kasCtrl.submittingVoid}
          onClose={() => {
            kasCtrl.setVoidTarget(null);
            kasCtrl.setVoidReason('');
          }}
          onConfirm={kasCtrl.handleConfirmVoid}
        />

        <ScheduleConfirmModals
          confirmAddScheduleOpen={schedulesCtrl.confirmAddScheduleOpen}
          addingSchedule={schedulesCtrl.addingSchedule}
          patrolUsers={data.patrolUsers}
          scheduleUserIds={schedulesCtrl.scheduleUserIds}
          scheduleDay={schedulesCtrl.scheduleDay}
          onCloseAddSchedule={() =>
            schedulesCtrl.setConfirmAddScheduleOpen(false)
          }
          onConfirmAddSchedule={schedulesCtrl.submitAddSchedule}
          deleteScheduleTarget={schedulesCtrl.deleteScheduleTarget}
          deletingScheduleId={schedulesCtrl.deletingScheduleId}
          onCloseDeleteSchedule={() =>
            schedulesCtrl.setDeleteScheduleTarget(null)
          }
          onConfirmDeleteSchedule={schedulesCtrl.confirmDeleteSchedule}
        />

        <ResetPinModal
          resetPinTarget={accountsCtrl.resetPinTarget}
          resettingPin={accountsCtrl.resettingPin}
          onClose={() => accountsCtrl.setResetPinTarget(null)}
          onConfirm={accountsCtrl.confirmResetUserPin}
        />

        <SuccessToast
          message={data.toast}
          onClose={() => data.setToast('')}
          offsetDesktop
        />

        <BendaharaBottomNav
          navItems={navItems}
          activeTab={tab}
          onSelectTab={handleSelectTab}
        />
      </div>
    </div>
  );
}
