import { describe, expect, it } from 'vitest';
import { computeDueNotifications, type NotifActivity, type NotifPrefs } from '@/lib/notifications';

const TZ = 'Asia/Karachi'; // UTC+5
const at = (hhmm: string, day = '2026-12-03') => new Date(`${day}T${hhmm}:00+05:00`);

const prefs: NotifPrefs = {
  remindersEnabled: true,
  morningEnabled: true,
  morningTime: '08:00',
  summaryEnabled: true,
  summaryTime: '20:00',
  missedEnabled: false,
  hour12: true,
};

const lecture: NotifActivity = {
  id: 'a1',
  stableId: 'a1',
  title: 'CS610 Lecture',
  startAt: at('10:00'),
  endAt: at('11:30'),
  status: 'PENDING',
  reminderMinutes: 10,
  hasOpenSession: false,
  trackedSeconds: 0,
  categoryName: 'Study',
};

const run = (now: Date, over: Partial<NotifPrefs> = {}, acts: NotifActivity[] = [lecture]) =>
  computeDueNotifications({ now, tz: TZ, prefs: { ...prefs, ...over }, activities: acts });

describe('reminder scheduling', () => {
  it('sends "starts in 10 minutes" at 9:50 for a 10:00 activity (the spec example)', () => {
    const due = run(at('09:50'), { morningEnabled: false, summaryEnabled: false });
    expect(due).toHaveLength(1);
    expect(due[0]).toMatchObject({ kind: 'REMINDER', title: 'Upcoming Activity', url: '/activities/a1' });
    expect(due[0].body).toContain('CS610 Lecture starts in 10 minutes.');
    expect(due[0].body).toContain('10:00 AM – 11:30 AM');
  });

  it('is not due before the reminder time', () => {
    expect(run(at('09:49'), { morningEnabled: false, summaryEnabled: false })).toHaveLength(0);
  });

  it('still sends a late reminder if the scheduler was delayed (within the window)', () => {
    const due = run(at('09:58'), { morningEnabled: false, summaryEnabled: false });
    expect(due[0].body).toContain('starts in 2 minutes');
  });

  it('does not send after the activity ended, or when already running / completed / cancelled', () => {
    const off = { morningEnabled: false, summaryEnabled: false };
    expect(run(at('11:40'), off)).toHaveLength(0);
    expect(run(at('09:55'), off, [{ ...lecture, hasOpenSession: true }])).toHaveLength(0);
    expect(run(at('09:55'), off, [{ ...lecture, status: 'COMPLETED' }])).toHaveLength(0);
    expect(run(at('09:55'), off, [{ ...lecture, status: 'CANCELLED' }])).toHaveLength(0);
  });

  it('respects the reminders switch and activities without a reminder', () => {
    const off = { morningEnabled: false, summaryEnabled: false };
    expect(run(at('09:55'), { ...off, remindersEnabled: false })).toHaveLength(0);
    expect(run(at('09:55'), off, [{ ...lecture, reminderMinutes: null }])).toHaveLength(0);
  });

  it('produces a stable dedupe key so the same reminder is never sent twice', () => {
    const off = { morningEnabled: false, summaryEnabled: false };
    expect(run(at('09:51'), off)[0].key).toBe(run(at('09:56'), off)[0].key);
  });
});

describe('morning notification, summary and missed activities', () => {
  it('morning: counts today’s activities and names the first one', () => {
    const second = { ...lecture, id: 'a2', stableId: 'a2', title: 'Development', startAt: at('09:00'), endAt: at('10:00'), reminderMinutes: null };
    const due = run(at('08:02'), { remindersEnabled: false, summaryEnabled: false }, [lecture, second]);
    expect(due).toHaveLength(1);
    expect(due[0].title).toBe('Good morning 👋');
    expect(due[0].body).toContain('You have 2 activities scheduled today.');
    expect(due[0].body).toContain('Development at 9:00 AM.');
    expect(due[0].key).toBe('morning:2026-12-03');
  });

  it('morning: nothing to say on an empty day', () => {
    expect(run(at('08:02'), { remindersEnabled: false, summaryEnabled: false }, [])).toHaveLength(0);
  });

  it('daily summary: tracked, completed, pending and the top category', () => {
    const done: NotifActivity = { ...lecture, status: 'COMPLETED', trackedSeconds: 3 * 3600 + 20 * 60, categoryName: 'Development' };
    const open: NotifActivity = { ...lecture, id: 'a3', stableId: 'a3', status: 'PENDING', trackedSeconds: 600, categoryName: 'Study' };
    const due = run(at('20:03'), { remindersEnabled: false, morningEnabled: false }, [done, open]);
    expect(due).toHaveLength(1);
    expect(due[0].title).toBe('Daily Activity Summary');
    expect(due[0].body).toContain('Tracked: 3h 30m');
    expect(due[0].body).toContain('Completed: 1');
    expect(due[0].body).toContain('Pending: 1');
    expect(due[0].body).toContain('Most time spent: Development — 3h 20m');
  });

  it('missed: only when enabled, after the end time, for unfinished activities', () => {
    const base = { remindersEnabled: false, morningEnabled: false, summaryEnabled: false };
    expect(run(at('11:40'), base)).toHaveLength(0); // disabled by default
    const due = run(at('11:40'), { ...base, missedEnabled: true });
    expect(due).toHaveLength(1);
    expect(due[0]).toMatchObject({ kind: 'MISSED', title: 'Missed Activity' });
    expect(due[0].body).toContain('Did you complete this activity?');
    expect(run(at('11:40'), { ...base, missedEnabled: true }, [{ ...lecture, status: 'COMPLETED' }])).toHaveLength(0);
  });

  it('uses the user’s timezone for "today" and the morning time', () => {
    // 03:30 UTC on Dec 3 is 08:30 in Karachi (morning window passed 08:00 + 15m? no: 30m late) -> not due.
    expect(run(new Date('2026-12-03T03:30:00Z'), { remindersEnabled: false, summaryEnabled: false })).toHaveLength(0);
    // 03:05 UTC is 08:05 in Karachi -> due.
    expect(run(new Date('2026-12-03T03:05:00Z'), { remindersEnabled: false, summaryEnabled: false })).toHaveLength(1);
  });
});
