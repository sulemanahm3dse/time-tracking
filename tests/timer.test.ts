import { describe, expect, it } from 'vitest';
import { formatClock, formatDuration } from '@/lib/format';
import { sessionSeconds, timerState, totalSeconds } from '@/lib/timer';

const t = (iso: string) => new Date(iso);

describe('timer calculation (derived from timestamps)', () => {
  it('sums multiple closed sessions: 45m + 30m = 1h 15m', () => {
    const sessions = [
      { startedAt: t('2026-12-03T05:00:00Z'), endedAt: t('2026-12-03T05:45:00Z') },
      { startedAt: t('2026-12-03T06:00:00Z'), endedAt: t('2026-12-03T06:30:00Z') },
    ];
    expect(totalSeconds(sessions, Date.now())).toBe(75 * 60);
    expect(formatDuration(75 * 60)).toBe('1h 15m');
  });

  it('counts an open session up to "now" and keeps counting after a long gap (sleep / throttled tab)', () => {
    const open = { startedAt: t('2026-12-03T05:00:00Z'), endedAt: null };
    expect(sessionSeconds(open, t('2026-12-03T05:00:10Z').getTime())).toBe(10);
    // The laptop slept for 3 hours: the next read is simply correct, nothing was accumulated.
    expect(sessionSeconds(open, t('2026-12-03T08:00:00Z').getTime())).toBe(3 * 3600);
  });

  it('does not count paused time: pause/resume leaves a gap between sessions', () => {
    const sessions = [
      { startedAt: t('2026-12-03T05:00:00Z'), endedAt: t('2026-12-03T05:10:00Z') }, // pause
      { startedAt: t('2026-12-03T05:40:00Z'), endedAt: null }, // resume 30 min later
    ];
    expect(totalSeconds(sessions, t('2026-12-03T05:50:00Z').getTime())).toBe(20 * 60);
  });

  it('never returns negative time (clock skew)', () => {
    const s = { startedAt: t('2026-12-03T05:00:10Z'), endedAt: null };
    expect(sessionSeconds(s, t('2026-12-03T05:00:00Z').getTime())).toBe(0);
  });

  it('derives idle / running / paused', () => {
    expect(timerState([])).toBe('idle');
    expect(timerState([{ startedAt: new Date(), endedAt: null }])).toBe('running');
    expect(timerState([{ startedAt: new Date(), endedAt: new Date() }])).toBe('paused');
  });

  it('formats the clock', () => {
    expect(formatClock(4363)).toBe('01:12:43');
    expect(formatClock(-5)).toBe('00:00:00');
  });
});
