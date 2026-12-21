export interface House {
  id: string;
  houseNumber: string;
  ownerName: string;
  qrToken: string;
  activeBalance: number;
  dailyRate: number;
  isActive?: boolean;
  users: { id: string; name: string; phone: string; role: string }[];
}

export interface ManagedUser {
  id: string;
  name: string;
  phone: string;
  role: 'WARGA' | 'BENDAHARA';
  houseId: string | null;
  isActive: boolean;
  createdAt?: string;
  house: { houseNumber: string } | null;
}

export interface TopupAdminItem {
  id: string;
  houseId: string;
  houseNumber: string;
  ownerName: string;
  amount: number;
  pgFee: number;
  channel: string;
  status: 'PENDING' | 'PAID' | 'EXPIRED';
  pgReference: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  createdByName: string;
  createdAt: string;
}

export interface PatrolUser {
  id: string;
  name: string;
  phone: string;
  role: string;
  house: { houseNumber: string } | null;
}

export interface Schedule {
  id: string;
  dayOfWeek: number;
  userId: string;
  user: PatrolUser;
}

export interface PayoutItem {
  id: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  status: 'REQUESTED' | 'PROCESSING' | 'SETTLED' | 'FAILED';
  proofUrl: string | null;
  notes: string | null;
  failureReason: string | null;
  requestedByName: string;
  processedAt: string | null;
  settledAt: string | null;
  failedAt: string | null;
  createdAt: string;
}

export type TabKey =
  | 'houses'
  | 'accounts'
  | 'schedules'
  | 'print'
  | 'kas'
  | 'settings';

export type TopupStatusFilter = 'ALL' | 'PENDING' | 'PAID' | 'EXPIRED';

export interface VoidTarget {
  kind: 'expense' | 'cash_topup';
  id: string;
  label: string;
}

export interface DeleteScheduleTarget {
  id: string;
  userName: string;
  dayName: string;
}

export interface ResetPinTarget {
  id: string;
  name: string;
}
