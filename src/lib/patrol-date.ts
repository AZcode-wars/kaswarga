/**
 * Menghitung tanggal siklus malam ronda (patrol_date) dalam zona waktu WIB (UTC+7).
 * Jika jam WIB < 6 (00:00 - 05:59 dini hari), siklus ronda dihitung sebagai tanggal kemarin.
 */
export function getPatrolDateWIB(now = new Date()): Date {
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const wibTime = new Date(now.getTime() + wibOffsetMs);
  const wibHour = wibTime.getUTCHours();

  if (wibHour < 6) {
    wibTime.setUTCDate(wibTime.getUTCDate() - 1);
  }

  const yyyy = wibTime.getUTCFullYear();
  const mm = String(wibTime.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(wibTime.getUTCDate()).padStart(2, '0');
  return new Date(`${yyyy}-${mm}-${dd}T00:00:00.000Z`);
}

export function getWibHour(now = new Date()): number {
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const wibTime = new Date(now.getTime() + wibOffsetMs);
  return wibTime.getUTCHours();
}

export function getWibTimeString(now = new Date()): string {
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const wibTime = new Date(now.getTime() + wibOffsetMs);
  const hh = String(wibTime.getUTCHours()).padStart(2, '0');
  const mm = String(wibTime.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const DAY_NAMES_ID = [
  'Ahad',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export function getPatrolDayOfWeekWIB(now = new Date()): number {
  return getPatrolDateWIB(now).getUTCDay();
}

export function formatDateISO(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function getPatrolDateISOWIB(now = new Date()): string {
  return formatDateISO(getPatrolDateWIB(now));
}

export function formatWibDateTime(input: Date | string): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(date)
    .replaceAll('.', ':');
}

export function formatPatrolWindowWib(startHour: number, endHour: number): string {
  const fmt = (h: number) => `${String(h).padStart(2, '0')}.00`;
  return `${fmt(startHour)} – ${fmt(endHour)} WIB`;
}

const MAX_OFFLINE_SYNC_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_CLOCK_SKEW_FUTURE_MS = 5 * 60 * 1000;

/**
 * Validasi opsional waktu scan dari antrean offline client.
 * Hanya diterima jika timestamp valid, tidak > 5 menit di masa depan,
 * dan tidak lebih lama dari 24 jam dari waktu server.
 */
export function resolveOfflineScanTime(
  scannedAtClient: unknown,
  now = new Date()
): { effectiveTime: Date; isOfflineSync: boolean } {
  if (typeof scannedAtClient !== 'string' || !scannedAtClient.trim()) {
    return { effectiveTime: now, isOfflineSync: false };
  }

  const parsed = new Date(scannedAtClient);
  if (Number.isNaN(parsed.getTime())) {
    return { effectiveTime: now, isOfflineSync: false };
  }

  const diffMs = now.getTime() - parsed.getTime();
  if (diffMs < -MAX_CLOCK_SKEW_FUTURE_MS || diffMs > MAX_OFFLINE_SYNC_AGE_MS) {
    return { effectiveTime: now, isOfflineSync: false };
  }

  return {
    effectiveTime: parsed.getTime() > now.getTime() ? now : parsed,
    isOfflineSync: true,
  };
}
