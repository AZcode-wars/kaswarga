/**
 * Menghitung tanggal siklus malam ronda (patrol_date) dalam zona waktu WIB (UTC+7).
 * Jika jam WIB < 12 (misal 00:00 - 04:00 dini hari), siklus ronda dihitung sebagai tanggal kemarin.
 */
export function getPatrolDateWIB(now = new Date()): Date {
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const wibTime = new Date(now.getTime() + wibOffsetMs);
  const wibHour = wibTime.getUTCHours();

  if (wibHour < 12) {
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
