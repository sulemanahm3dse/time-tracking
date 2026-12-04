// Recurrence evaluation on local calendar dates ("yyyy-MM-dd"). No rows are generated; callers ask
// "does this rule occur on day D?" for the days they need.
import { addDaysStr, daysBetween, eachDay, isoWeekday } from '@/lib/time';

export const FREQUENCIES = ['DAILY', 'WEEKDAYS', 'WEEKLY', 'SPECIFIC_DAYS', 'CUSTOM'] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export interface RuleLike {
  freq: Frequency;
  /** CUSTOM only: repeat every N weeks on `byWeekday`. */
  interval: number;
  /** ISO weekdays, 1 = Monday ... 7 = Sunday. */
  byWeekday: number[];
  /** Inclusive last day, "yyyy-MM-dd". */
  until: string | null;
}

export function parseByWeekday(value: string | null | undefined): number[] {
  return (value ?? '')
    .split(',')
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 7);
}

export const serializeByWeekday = (days: number[]) =>
  [...new Set(days)].sort((a, b) => a - b).join(',');

const mondayOf = (day: string) => addDaysStr(day, -(isoWeekday(day) - 1));

/**
 * @param startDate local date of the first occurrence (the template's own date)
 * @param day       the local date being tested
 */
export function occursOn(rule: RuleLike, startDate: string, day: string): boolean {
  if (day < startDate) return false;
  if (rule.until && day > rule.until) return false;
  const wd = isoWeekday(day);
  switch (rule.freq) {
    case 'DAILY':
      return true;
    case 'WEEKDAYS':
      return wd <= 5;
    case 'WEEKLY':
      return wd === isoWeekday(startDate);
    case 'SPECIFIC_DAYS':
      return rule.byWeekday.includes(wd);
    case 'CUSTOM': {
      if (!rule.byWeekday.includes(wd)) return false;
      const weeks = Math.round(daysBetween(mondayOf(startDate), mondayOf(day)) / 7);
      return weeks % Math.max(1, rule.interval) === 0;
    }
  }
}

export function occurrencesInRange(
  rule: RuleLike,
  startDate: string,
  from: string,
  to: string,
): string[] {
  const first = from < startDate ? startDate : from;
  const last = rule.until && rule.until < to ? rule.until : to;
  if (first > last) return [];
  return eachDay(first, last).filter((d) => occursOn(rule, startDate, d));
}

export function describeRule(rule: RuleLike): string {
  const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const days = rule.byWeekday.map((d) => names[d - 1]).join(', ');
  switch (rule.freq) {
    case 'DAILY':
      return 'Every day';
    case 'WEEKDAYS':
      return 'Every weekday (Mon–Fri)';
    case 'WEEKLY':
      return 'Every week';
    case 'SPECIFIC_DAYS':
      return `Every ${days}`;
    case 'CUSTOM':
      return `Every ${rule.interval === 1 ? 'week' : `${rule.interval} weeks`} on ${days}`;
  }
}
