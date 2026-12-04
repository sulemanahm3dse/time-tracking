import { describe, expect, it } from 'vitest';
import { occurrencesInRange, occursOn, parseByWeekday, serializeByWeekday, type RuleLike } from '@/lib/recurrence';

const rule = (r: Partial<RuleLike> & Pick<RuleLike, 'freq'>): RuleLike => ({
  interval: 1,
  byWeekday: [],
  until: null,
  ...r,
});

// 2026-12-07 is a Monday.
const START = '2026-12-07';

describe('recurrence rules', () => {
  it('every day', () => {
    expect(occurrencesInRange(rule({ freq: 'DAILY' }), START, '2026-12-07', '2026-12-13')).toHaveLength(7);
  });

  it('every weekday = Monday to Friday (the "Study CS610 Mon–Fri" example)', () => {
    expect(occurrencesInRange(rule({ freq: 'WEEKDAYS' }), START, '2026-12-07', '2026-12-13')).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
    ]);
  });

  it('every week repeats on the weekday of the first occurrence', () => {
    expect(occurrencesInRange(rule({ freq: 'WEEKLY' }), '2026-12-09', '2026-12-01', '2026-12-31')).toEqual([
      '2026-12-09',
      '2026-12-16',
      '2026-12-23',
      '2026-12-30',
    ]);
  });

  it('specific weekdays', () => {
    const r = rule({ freq: 'SPECIFIC_DAYS', byWeekday: [1, 3, 5] });
    expect(occurrencesInRange(r, START, '2026-12-07', '2026-12-13')).toEqual(['2026-12-07', '2026-12-09', '2026-12-11']);
  });

  it('custom: every 2 weeks on Tue/Thu', () => {
    const r = rule({ freq: 'CUSTOM', interval: 2, byWeekday: [2, 4] });
    expect(occurrencesInRange(r, START, '2026-12-07', '2026-12-31')).toEqual([
      '2026-12-08',
      '2026-12-10',
      '2026-12-22',
      '2026-12-24',
    ]);
  });

  it('never occurs before its start date', () => {
    expect(occursOn(rule({ freq: 'DAILY' }), START, '2026-12-06')).toBe(false);
  });

  it('respects the inclusive "until" date', () => {
    const r = rule({ freq: 'DAILY', until: '2026-12-09' });
    expect(occurrencesInRange(r, START, '2026-12-01', '2026-12-31')).toEqual(['2026-12-07', '2026-12-08', '2026-12-09']);
  });

  it('computes any range without creating rows: a year of dailies is a pure calculation', () => {
    expect(occurrencesInRange(rule({ freq: 'DAILY' }), START, '2026-12-07', '2027-12-06')).toHaveLength(365);
  });

  it('serialises weekdays safely', () => {
    expect(serializeByWeekday([5, 1, 3, 3])).toBe('1,3,5');
    expect(parseByWeekday('1,3,x,9,5')).toEqual([1, 3, 5]);
    expect(parseByWeekday('')).toEqual([]);
  });
});
