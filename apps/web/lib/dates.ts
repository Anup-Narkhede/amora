const pad = (value: number) => String(value).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD. (`toISOString` would give the UTC date.) */
export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayLocal(now: Date = new Date()): string {
  return toIsoDate(now);
}

/** Reads YYYY-MM-DD as local midnight, and any other format as `Date` does. */
export function parseDate(value: string | undefined | null): Date | null {
  const text = String(value ?? '').trim();
  if (!text) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const date = iso ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])) : new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function addDays(isoDate: string, days: number): string {
  const date = parseDate(isoDate);
  if (!date) return isoDate;
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

/** "Dec 29, 2026" */
export function formatDate(date: Date = new Date()): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** "04:05 PM" */
export function formatTime(date: Date = new Date()): string {
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

/** Whether a stored date ("2026-12-02", "Dec 2, 2026" or "Dec 2") is the given day. */
export function isSameDay(stored: string | undefined, isoDate: string): boolean {
  const day = parseDate(isoDate);
  const text = String(stored ?? '').trim();
  if (!day || !text) return false;
  const withoutYear = day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  if (text === withoutYear) return true;
  const date = parseDate(text);
  return date !== null && toIsoDate(date) === toIsoDate(day);
}
