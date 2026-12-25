import { fetchWithTimeout, REQUEST_TIMEOUT_MS } from '@/lib/fetch-timeout';
import type { QueuedScan } from '../types';

export { fetchWithTimeout, REQUEST_TIMEOUT_MS };

export const OFFLINE_QUEUE_KEY = 'kaswarga_patrol_offline_queue_v1';
export const STATUS_CACHE_KEY = 'kaswarga_patrol_status_cache_v1';
export const SESSION_CACHE_KEY = 'kaswarga_patrol_session_cache_v1';

export interface CachedPatrolSession {
  userName: string;
  hasHouse: boolean;
  scheduledDays: number[];
  cachedAt: string;
}

export function readOfflineQueue(): QueuedScan[] {
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeOfflineQueue(queue: QueuedScan[]) {
  try {
    window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota errors
  }
}

export function readCachedPatrolSession(): CachedPatrolSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedPatrolSession>;
    if (
      typeof parsed.userName !== 'string' ||
      !Array.isArray(parsed.scheduledDays)
    ) {
      return null;
    }
    return {
      userName: parsed.userName,
      hasHouse: Boolean(parsed.hasHouse),
      scheduledDays: parsed.scheduledDays.filter(
        (d): d is number => typeof d === 'number'
      ),
      cachedAt:
        typeof parsed.cachedAt === 'string'
          ? parsed.cachedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function writeCachedPatrolSession(session: CachedPatrolSession) {
  try {
    window.localStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearCachedPatrolSession() {
  try {
    window.localStorage.removeItem(SESSION_CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function hashQrToken(
  qrToken: string
): Promise<string | undefined> {
  try {
    if (
      typeof window === 'undefined' ||
      !window.crypto?.subtle ||
      typeof TextEncoder === 'undefined'
    ) {
      return undefined;
    }
    const bytes = new TextEncoder().encode(qrToken);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 16);
  } catch {
    return undefined;
  }
}

export interface SyncQueueOutcome {
  remaining: QueuedScan[];
  syncedCount: number;
  archivedNotices: string[];
  rateLimitedWaitSec: number | null;
  rateLimitedMsg: string | null;
}

export async function syncPendingPatrolQueue(): Promise<SyncQueueOutcome> {
  const current = readOfflineQueue();
  const pendingItems = current.filter((i) => i.status === 'pending');
  let remaining = [...current];
  let syncedCount = 0;
  const archivedNotices: string[] = [];
  let rateLimitedWaitSec: number | null = null;
  let rateLimitedMsg: string | null = null;

  for (const item of pendingItems) {
    try {
      const res = await fetchWithTimeout('/api/patrol/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          qrToken: item.qrToken,
          notes: item.notes,
          scannedAtClient: item.scannedAtClient,
        }),
      });

      if (res.ok) {
        remaining = remaining.filter((x) => x.clientId !== item.clientId);
        syncedCount += 1;
      } else if (res.status === 409) {
        const data = await res.json().catch(() => ({}));
        if (
          data.code === 'HOUSE_ARCHIVED' ||
          /diarsipkan/i.test(String(data.error ?? ''))
        ) {
          archivedNotices.push(
            data.houseNumber
              ? `Rumah ${data.houseNumber} berstatus arsip dan dilewati.`
              : data.error || 'Rumah berstatus arsip dan dilewati.'
          );
        }
        remaining = remaining.filter((x) => x.clientId !== item.clientId);
      } else if (res.status === 429) {
        const data = await res.json().catch(() => ({}));
        rateLimitedWaitSec =
          typeof data.retryAfterSec === 'number' && data.retryAfterSec > 0
            ? data.retryAfterSec
            : 10;
        rateLimitedMsg =
          data.error ||
          'Menunggu jeda antar scan sebelum sinkronisasi berikutnya.';
        break;
      } else {
        const data = await res.json().catch(() => ({}));
        remaining = remaining.map((x) =>
          x.clientId === item.clientId
            ? {
                ...x,
                status: 'failed' as const,
                error: data.error || `Gagal sinkron (HTTP ${res.status}).`,
              }
            : x
        );
      }
    } catch {
      // Network dropped again while syncing; stop and keep remaining pending
      break;
    }
  }

  writeOfflineQueue(remaining);
  return {
    remaining,
    syncedCount,
    archivedNotices,
    rateLimitedWaitSec,
    rateLimitedMsg,
  };
}

export function playBeep(success: boolean) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = success ? 'sine' : 'sawtooth';
    osc.frequency.value = success ? 880 : 240;
    gain.gain.value = 0.2;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close();
    }, 180);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

export function vibrateSuccess() {
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      navigator.vibrate([120, 60, 120]);
    }
  } catch {
    // Ignore vibration errors on unsupported browsers
  }
}
