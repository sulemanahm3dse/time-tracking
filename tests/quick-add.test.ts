import { describe, expect, it } from 'vitest';
import { parseQuickAdd, type QuickAddContext } from '@/lib/quick-add';

const ctx: QuickAddContext = {
  today: '2026-12-03',
  nowTime: '09:07',
  defaultDurationMinutes: 60,
  categories: [
    { id: 'c-study', name: 'Study' },
    { id: 'c-dev', name: 'Development' },
  ],
};

describe('quick add parsing', () => {
  it('parses the spec example: "Study CS610 7pm 1h"', () => {
    const r = parseQuickAdd('Study CS610 7pm 1h', ctx)!;
    expect(r).toMatchObject({
      title: 'Study CS610',
      startTime: '19:00',
      endTime: '20:00',
      durationMinutes: 60,
      date: '2026-12-03',
      categoryId: 'c-study',
    });
  });

  it('parses 24-hour times, minutes and "tomorrow"', () => {
    const r = parseQuickAdd('Standup tomorrow 14:00 15min', ctx)!;
    expect(r).toMatchObject({ title: 'Standup', date: '2026-12-04', startTime: '14:00', endTime: '14:15' });
  });

  it('handles 12am / 12pm and minutes in am/pm times', () => {
    expect(parseQuickAdd('Gym 6:30am 45m', ctx)).toMatchObject({ startTime: '06:30', endTime: '07:15' });
    expect(parseQuickAdd('Lunch 12pm', ctx)).toMatchObject({ startTime: '12:00' });
    expect(parseQuickAdd('Night owl 12am', ctx)).toMatchObject({ startTime: '00:00' });
  });

  it('parses compound durations and uses the default when omitted', () => {
    expect(parseQuickAdd('Deep work 9am 1h 30m', ctx)).toMatchObject({ durationMinutes: 90, endTime: '10:30' });
    expect(parseQuickAdd('Read 3pm', ctx)).toMatchObject({ durationMinutes: 60, endTime: '16:00' });
  });

  it('falls back to the next quarter hour when no time is given', () => {
    expect(parseQuickAdd('Write report', ctx)).toMatchObject({ startTime: '09:15', usedDefaultTime: true });
  });

  it('returns null when there is no title', () => {
    expect(parseQuickAdd('7pm 1h', ctx)).toBeNull();
    expect(parseQuickAdd('   ', ctx)).toBeNull();
  });
});
