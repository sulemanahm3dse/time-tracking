import { describe, expect, it } from 'vitest';
import {
  addDaysStr,
  endOfMonthStr,
  isoWeekday,
  localDayBounds,
  startOfWeekStr,
  toLocalDateStr,
  toLocalTimeStr,
  zonedDateTime,
} from '@/lib/time';

describe('timezone conversion', () => {
  it('converts local wall-clock time to UTC and back (Asia/Karachi, UTC+5)', () => {
    const utc = zonedDateTime('2026-12-03', '19:00', 'Asia/Karachi');
    expect(utc.toISOString()).toBe('2026-12-03T14:00:00.000Z');
    expect(toLocalTimeStr(utc, 'Asia/Karachi')).toBe('19:00');
    expect(toLocalDateStr(utc, 'Asia/Karachi')).toBe('2026-12-03');
  });

  it('puts a late-evening UTC instant on the next local day', () => {
    const utc = new Date('2026-12-03T22:30:00Z');
    expect(toLocalDateStr(utc, 'Asia/Karachi')).toBe('2026-12-04');
    expect(toLocalDateStr(utc, 'UTC')).toBe('2026-12-03');
  });

  it('handles daylight-saving days: 23h in spring, 25h in autumn (America/New_York)', () => {
    const hours = (d: string) => {
      const { start, end } = localDayBounds(d, 'America/New_York');
      return (end.getTime() - start.getTime()) / 3_600_000;
    };
    expect(hours('2026-03-08')).toBe(23);
    expect(hours('2026-11-01')).toBe(25);
    expect(hours('2026-06-15')).toBe(24);
  });

  it('keeps the same local time across a DST change', () => {
    const before = zonedDateTime('2026-03-07', '09:00', 'America/New_York'); // EST, UTC-5
    const after = zonedDateTime('2026-03-09', '09:00', 'America/New_York'); // EDT, UTC-4
    expect(before.toISOString()).toBe('2026-03-07T14:00:00.000Z');
    expect(after.toISOString()).toBe('2026-03-09T13:00:00.000Z');
  });

  it('does not hard-code a zone: the same instant is a different local day elsewhere', () => {
    const t = new Date('2026-12-03T23:30:00Z');
    expect(toLocalDateStr(t, 'Pacific/Auckland')).toBe('2026-12-04');
    expect(toLocalDateStr(t, 'America/Los_Angeles')).toBe('2026-12-03');
  });
});

describe('calendar date arithmetic', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDaysStr('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysStr('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('computes ISO weekdays (Mon = 1, Sun = 7)', () => {
    expect(isoWeekday('2026-12-07')).toBe(1); // Monday
    expect(isoWeekday('2026-12-13')).toBe(7); // Sunday
  });

  it('finds the start of the week for either first-day setting', () => {
    expect(startOfWeekStr('2026-12-03', 1)).toBe('2026-11-30'); // Thursday -> Monday
    expect(startOfWeekStr('2026-12-03', 0)).toBe('2026-11-29'); // -> Sunday
  });

  it('finds the end of a month, leap years included', () => {
    expect(endOfMonthStr('2028-02-10')).toBe('2028-02-29');
    expect(endOfMonthStr('2026-12-03')).toBe('2026-12-31');
  });
});
