export interface QueuedScan {
  clientId: string;
  qrToken: string;
  qrTokenHash?: string;
  notes?: string;
  scannedAtClient: string;
  patrolDate: string;
  status: 'pending' | 'failed';
  error?: string;
}

export interface ChecklistHouse {
  id: string;
  houseNumber: string;
  ownerName: string;
  activeBalance: number;
  dailyRate: number;
  qrTokenHash?: string;
  scanned: boolean;
  patrolLog: {
    amountCollected: number;
    notes: string | null;
    scannedAt: string;
    patrolUserName: string;
  } | null;
}

export interface PatrolStatusResponse {
  patrolDate: string;
  wibHour: number;
  patrolWindow: { startHour: number; endHour: number };
  withinWindow: boolean;
  testBypass?: boolean;
  checklist: ChecklistHouse[];
}

export type FilterKey = 'all' | 'pending' | 'done';

export interface ScanModalState {
  kind: 'success' | 'already_scanned' | 'archived' | 'queued';
  title: string;
  detail: string;
  amountText?: string;
  isZeroBalance?: boolean;
  patrolLogId?: string;
  queuedClientId?: string;
}
