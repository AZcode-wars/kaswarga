export interface PatrolHistoryItem {
  id: string;
  patrolDate: string;
  amountCollected: number;
  notes: string | null;
  scannedAt: string;
  patrolUserName: string;
}

export interface TopupHistoryItem {
  id: string;
  amount: number;
  pgFee: number;
  channel: string;
  status: string;
  pgReference: string | null;
  qrString: string | null;
  qrUrl: string | null;
  expiresAt: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface WargaClientProps {
  userName: string;
  hasHouse?: boolean;
  canPatrolToday: boolean;
  scheduledDays?: number[];
  isBendahara?: boolean;
  paymentMode: 'MOCK' | 'MIDTRANS_SANDBOX' | 'MIDTRANS_PRODUCTION';
  house: {
    id: string;
    houseNumber: string;
    ownerName: string;
    activeBalance: number;
    dailyRate: number;
  } | null;
  patrolHistory: PatrolHistoryItem[];
  topupHistory: TopupHistoryItem[];
}

export type WargaTab = 'home' | 'topup' | 'kas' | 'settings';

export interface ActiveQrisState {
  id: string;
  amount: number;
  pgReference: string;
  qrString: string | null;
  qrUrl: string | null;
  status: string;
  mode: 'MOCK' | 'MIDTRANS_SANDBOX' | 'MIDTRANS_PRODUCTION';
}
