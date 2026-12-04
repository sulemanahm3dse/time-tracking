import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/prisma';
import { activityInputSchema, type ActivityInput } from '@/lib/validations/activity';
import * as activities from '@/server/services/activity-service';
import * as categories from '@/server/services/category-service';
import { exportData, importData } from '@/server/services/data-service';
import * as timer from '@/server/services/timer-service';
import { AppError } from '@/lib/errors';

const input = (over: Partial<ActivityInput> = {}): ActivityInput => ({
  title: 'CS610 Lecture',
  date: '2026-12-07', // a Monday
  startTime: '10:00',
  endTime: '11:30',
  priority: 'MEDIUM',
  reminderMinutes: 10,
  ...over,
});

async function makeUser(email: string) {
  const user = await prisma.user.create({
    data: { email, passwordHash: 'x', timezone: 'Asia/Karachi', notificationPreference: { create: {} }, settings: { create: {} } },
  });
  await categories.ensureDefaultCategories(user.id);
  return user.id;
}

// Status-sensitive tests use a far-future date so they never turn into MISSED as real time passes.
const FUTURE = '2099-01-01';
const MIN = 60_000;
const ago = (minutes: number) => new Date(Date.now() - minutes * MIN);

let alice: string;
let bob: string;

beforeEach(async () => {
  await prisma.user.deleteMany();
  alice = await makeUser('alice@example.com');
  bob = await makeUser('bob@example.com');
});

describe('activity creation', () => {
  it('stores times as UTC computed from the user’s timezone', async () => {
    const a = await activities.create(alice, input());
    expect(a.startAt).toBe('2026-12-07T05:00:00.000Z'); // 10:00 in Karachi (UTC+5)
    expect(a.endAt).toBe('2026-12-07T06:30:00.000Z');
    expect(a.status).toBe('PENDING');
    expect(a.reminderMinutes).toBe(10);
  });

  it('rejects an end time that is not after the start time', () => {
    const bad = activityInputSchema.safeParse(input({ startTime: '11:00', endTime: '10:00' }));
    expect(bad.success).toBe(false);
    expect(activityInputSchema.safeParse(input({ title: '   ' })).success).toBe(false);
  });

  it('seeds default categories in the database, not the UI', async () => {
    const list = await categories.list(alice);
    expect(list.map((c) => c.name)).toEqual(
      expect.arrayContaining(['Development', 'Study', 'Work', 'Meeting', 'Exercise', 'Personal', 'Break', 'Other']),
    );
    const custom = await categories.create(alice, { name: 'Reading', icon: '📖', color: '#112233', description: null });
    expect((await categories.list(alice)).some((c) => c.id === custom.id)).toBe(true);
  });
});

describe('timer: start, pause, resume, stop, complete', () => {
  it('records separate sessions and totals them from timestamps (45m + ~10m)', async () => {
    const a = await activities.create(alice, input({ date: FUTURE }));

    await timer.perform(alice, a.id, 'start', { at: ago(60) });
    let cur = await timer.perform(alice, a.id, 'pause', { at: ago(15) });
    expect(cur.status).toBe('PAUSED');
    expect(cur.sessions).toHaveLength(1);

    cur = await timer.perform(alice, a.id, 'resume', { at: ago(10) });
    expect(cur.status).toBe('ACTIVE');
    cur = await timer.perform(alice, a.id, 'pause', { at: new Date() });

    expect(cur.sessions).toHaveLength(2);
    // 45 minutes + ~10 minutes, derived purely from stored timestamps
    expect(cur.trackedSeconds).toBeGreaterThanOrEqual(45 * 60 + 9 * 60);
    expect(cur.trackedSeconds).toBeLessThanOrEqual(45 * 60 + 11 * 60);

    const rows = await prisma.activitySession.findMany({ where: { activityId: a.id } });
    expect(rows.every((r) => r.endedAt && r.duration !== null)).toBe(true);
  });

  it('is idempotent: repeating an action (double click / offline replay) changes nothing', async () => {
    const a = await activities.create(alice, input());
    await timer.perform(alice, a.id, 'start');
    await timer.perform(alice, a.id, 'start');
    await timer.perform(alice, a.id, 'pause');
    await timer.perform(alice, a.id, 'pause');
    expect(await prisma.activitySession.count({ where: { activityId: a.id } })).toBe(1);
  });

  it('complete closes the running session and marks the activity completed', async () => {
    const a = await activities.create(alice, input());
    await timer.perform(alice, a.id, 'start', { at: ago(30) });
    const done = await timer.perform(alice, a.id, 'complete');
    expect(done.status).toBe('COMPLETED');
    expect(done.completedAt).not.toBeNull();
    expect(done.openSessionStartedAt).toBeNull();
    expect(done.trackedSeconds).toBeGreaterThanOrEqual(29 * 60);
    await expect(timer.perform(alice, a.id, 'start')).rejects.toMatchObject({ code: 'NOT_TRACKABLE' });
    expect((await timer.perform(alice, a.id, 'reopen')).status).not.toBe('COMPLETED');
  });

  it('allows one running activity: starting another raises ANOTHER_ACTIVE, unless stopOthers', async () => {
    const dev = await activities.create(alice, input({ title: 'Development', date: FUTURE }));
    const study = await activities.create(alice, input({ title: 'Study', date: FUTURE }));
    await timer.perform(alice, dev.id, 'start', { at: ago(20) });

    const err = await timer.perform(alice, study.id, 'start').catch((e) => e);
    expect(err).toBeInstanceOf(AppError);
    expect(err).toMatchObject({ status: 409, code: 'ANOTHER_ACTIVE', data: { title: 'Development' } });

    const started = await timer.perform(alice, study.id, 'start', { stopOthers: true });
    expect(started.status).toBe('ACTIVE');
    expect((await activities.getById(alice, dev.id)).status).toBe('PAUSED');
    expect(await prisma.activitySession.count({ where: { userId: alice, endedAt: null } })).toBe(1);
    expect((await activities.getActive(alice))?.id).toBe(study.id);
  });

  it('never accepts a replayed timestamp from the future', async () => {
    const a = await activities.create(alice, input());
    await timer.perform(alice, a.id, 'start', { at: new Date(Date.now() + 3_600_000) });
    const s = await prisma.activitySession.findFirstOrThrow({ where: { activityId: a.id } });
    expect(s.startedAt.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('shows MISSED once the end time passes without completion', async () => {
    const a = await activities.create(alice, input({ date: '2020-01-01' }));
    expect(a.status).toBe('MISSED');
  });
});

describe('recurring activities', () => {
  const weekdays = { freq: 'WEEKDAYS' as const, interval: 1, byWeekday: [], until: null };

  it('stores one rule and generates occurrences on the fly (no per-day rows)', async () => {
    const a = await activities.create(alice, input({ title: 'Study CS610', startTime: '19:00', endTime: '20:00', repeat: weekdays }));
    const week = await activities.listForDays(alice, '2026-12-07', '2026-12-13');
    expect(week.filter((x) => x.title === 'Study CS610')).toHaveLength(5); // Mon–Fri
    expect(week[0].startAt).toBe('2026-12-07T14:00:00.000Z'); // 19:00 Karachi
    expect(await prisma.activity.count({ where: { userId: alice } })).toBe(1);
    expect(await prisma.recurrenceRule.count()).toBe(1);

    // A far-away range is still just a calculation.
    const year = await activities.listForDays(alice, '2027-01-01', '2027-12-31');
    expect(year.length).toBeGreaterThan(200);
    expect(await prisma.activity.count({ where: { userId: alice } })).toBe(1);
    expect(a.isTemplate).toBe(true);
  });

  it('materializes only the occurrence you touch, once', async () => {
    const tpl = await activities.create(alice, input({ repeat: weekdays }));
    const wed = activities.virtualId(tpl.id, '2026-12-09');

    await timer.perform(alice, wed, 'start', { at: ago(5) });
    await timer.perform(alice, wed, 'pause');
    await timer.perform(alice, wed, 'resume');
    expect(await prisma.activity.count({ where: { userId: alice } })).toBe(2);

    const week = await activities.listForDays(alice, '2026-12-07', '2026-12-13');
    expect(week).toHaveLength(5); // the real row replaces its virtual twin, nothing is duplicated
    expect(week.find((x) => x.occurrenceDate === '2026-12-09')?.isVirtual).toBe(false);
  });

  it('deleting one day cancels that occurrence; deleting the series removes the rule', async () => {
    const tpl = await activities.create(alice, input({ repeat: weekdays }));
    await activities.remove(alice, activities.virtualId(tpl.id, '2026-12-10'), 'occurrence');
    const week = await activities.listForDays(alice, '2026-12-07', '2026-12-13');
    expect(week.find((x) => x.occurrenceDate === '2026-12-10')?.status).toBe('CANCELLED');
    expect(week.filter((x) => x.status !== 'CANCELLED')).toHaveLength(4);

    await activities.remove(alice, tpl.id, 'series');
    expect(await prisma.recurrenceRule.count()).toBe(0);
  });

  it('editing the series changes the time of every occurrence', async () => {
    const tpl = await activities.create(alice, input({ repeat: weekdays }));
    await activities.update(alice, tpl.id, input({ startTime: '11:00', endTime: '12:00', repeat: weekdays }), 'series');
    const week = await activities.listForDays(alice, '2026-12-07', '2026-12-13');
    expect(new Set(week.map((x) => x.startAt.slice(11, 16)))).toEqual(new Set(['06:00'])); // 11:00 Karachi
  });
});

describe('user authorization (every query is user-scoped)', () => {
  it('another user cannot read, edit, delete or time someone else’s activity', async () => {
    const a = await activities.create(alice, input());
    await expect(activities.getById(bob, a.id)).rejects.toMatchObject({ status: 404 });
    await expect(activities.update(bob, a.id, input({ title: 'hacked' }))).rejects.toMatchObject({ status: 404 });
    await expect(activities.remove(bob, a.id)).rejects.toMatchObject({ status: 404 });
    await expect(timer.perform(bob, a.id, 'start')).rejects.toMatchObject({ status: 404 });
    expect((await activities.getById(alice, a.id)).title).toBe('CS610 Lecture');
    expect(await prisma.activitySession.count()).toBe(0);
  });

  it('lists never include another user’s activities, including generated occurrences', async () => {
    await activities.create(alice, input({ repeat: { freq: 'DAILY', interval: 1, byWeekday: [], until: null } }));
    expect(await activities.listForDays(bob, '2026-12-07', '2026-12-13')).toHaveLength(0);
    expect(await activities.listForDays(alice, '2026-12-07', '2026-12-13')).toHaveLength(7);
  });

  it('cannot materialize or time another user’s recurring template', async () => {
    const tpl = await activities.create(alice, input({ repeat: { freq: 'DAILY', interval: 1, byWeekday: [], until: null } }));
    await expect(timer.perform(bob, activities.virtualId(tpl.id, '2026-12-08'), 'start')).rejects.toMatchObject({ status: 404 });
    expect(await prisma.activity.count({ where: { userId: bob } })).toBe(0);
  });

  it('cannot attach another user’s category or edit/delete it', async () => {
    const aliceCats = await categories.list(alice);
    await expect(activities.create(bob, input({ categoryId: aliceCats[0].id }))).rejects.toMatchObject({ status: 400 });
    await expect(
      categories.update(bob, aliceCats[0].id, { name: 'x', icon: 'x', color: '#000000', description: null }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(categories.remove(bob, aliceCats[0].id)).rejects.toMatchObject({ status: 404 });
  });

  it('a running timer for one user does not block another', async () => {
    const a = await activities.create(alice, input());
    const b = await activities.create(bob, input());
    await timer.perform(alice, a.id, 'start');
    await expect(timer.perform(bob, b.id, 'start')).resolves.toMatchObject({ status: 'ACTIVE' });
  });
});

describe('export / import', () => {
  it('round-trips activities, recurrence, categories and sessions into another account', async () => {
    const cat = (await categories.list(alice)).find((c) => c.name === 'Study')!;
    const one = await activities.create(alice, input({ categoryId: cat.id }));
    await timer.perform(alice, one.id, 'start', { at: ago(30) });
    await timer.perform(alice, one.id, 'complete');
    const tpl = await activities.create(alice, input({ title: 'Daily', repeat: { freq: 'DAILY', interval: 1, byWeekday: [], until: null } }));
    await timer.perform(alice, activities.virtualId(tpl.id, '2026-12-08'), 'start', { at: ago(5) });
    await timer.perform(alice, activities.virtualId(tpl.id, '2026-12-08'), 'stop');

    const exported = JSON.parse(JSON.stringify(await exportData(alice)));
    const result = await importData(bob, exported);
    expect(result).toMatchObject({ activities: 3, sessions: 2 });

    const bobList = await activities.listForDays(bob, '2026-12-07', '2026-12-13');
    expect(bobList.find((x) => x.title === 'CS610 Lecture')?.status).toBe('COMPLETED');
    expect(bobList.find((x) => x.title === 'CS610 Lecture')?.category?.name).toBe('Study');
    expect(bobList.filter((x) => x.title === 'Daily')).toHaveLength(7);
    // Imported data belongs to bob only.
    expect(await prisma.activity.count({ where: { userId: bob } })).toBe(3);
  });

  it('rejects malformed imports with a validation error and changes nothing', async () => {
    await expect(importData(bob, { version: 2, activities: 'nope' })).rejects.toMatchObject({ status: 400, code: 'BAD_IMPORT' });
    expect(await prisma.activity.count({ where: { userId: bob } })).toBe(0);
  });
});
