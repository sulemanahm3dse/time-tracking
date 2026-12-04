// Timezone-aware helpers. DB timestamps are UTC; "local" always means the user's IANA zone.
// Using TZDate keeps everything DST-correct (a 02:30 that doesn't exist, 25-hour days, etc.).
import { TZDate } from '@date-fns/tz';

export const pad = (n: number) => String(n).padStart(2, '0');

export function parseDateStr(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { y, m, d };
}

/** Local wall-clock date + "HH:mm" in `tz` -> the corresponding UTC instant. */
export function zonedDateTime(dateStr: string, timeStr: string, tz: string): Date {
  const { y, m, d } = parseDateStr(dateStr);
  const [h, mi] = timeStr.split(':').map(Number);
  return new Date(new TZDate(y, m - 1, d, h, mi, 0, 0, tz).getTime());
}

/** UTC instants for the start (inclusive) and end (exclusive) of a local calendar day. */
export function localDayBounds(dateStr: string, tz: string) {
  const { y, m, d } = parseDateStr(dateStr);
  return {
    start: new Date(new TZDate(y, m - 1, d, 0, 0, 0, 0, tz).getTime()),
    end: new Date(new TZDate(y, m - 1, d + 1, 0, 0, 0, 0, tz).getTime()),
  };
}

export function toLocalDateStr(date: Date, tz: string): string {
  const z = new TZDate(date.getTime(), tz);
  return `${z.getFullYear()}-${pad(z.getMonth() + 1)}-${pad(z.getDate())}`;
}

export function toLocalTimeStr(date: Date, tz: string): string {
  const z = new TZDate(date.getTime(), tz);
  return `${pad(z.getHours())}:${pad(z.getMinutes())}`;
}

// ---- pure calendar-date arithmetic on "yyyy-MM-dd" strings (no timezone involved) ----

export function addDaysStr(dateStr: string, n: number): string {
  const { y, m, d } = parseDateStr(dateStr);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export function isoWeekday(dateStr: string): number {
  const { y, m, d } = parseDateStr(dateStr);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return w === 0 ? 7 : w;
}

export function daysBetween(a: string, b: string): number {
  const pa = parseDateStr(a);
  const pb = parseDateStr(b);
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86_400_000);
}

export function eachDay(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDaysStr(d, 1)) out.push(d);
  return out;
}

/** Start of the week containing `dateStr`. `firstDay` uses JS numbering (0 = Sunday ... 6 = Saturday). */
export function startOfWeekStr(dateStr: string, firstDay: number): string {
  const { y, m, d } = parseDateStr(dateStr);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDaysStr(dateStr, -((dow - firstDay + 7) % 7));
}

export function startOfMonthStr(dateStr: string): string {
  return `${dateStr.slice(0, 7)}-01`;
}

export function endOfMonthStr(dateStr: string): string {
  const { y, m } = parseDateStr(dateStr);
  return addDaysStr(`${y}-${pad(m)}-01`, new Date(Date.UTC(y, m, 0)).getUTCDate() - 1);
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
