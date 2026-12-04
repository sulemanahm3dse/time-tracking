import { prisma } from '@/lib/prisma';
import { computeDueNotifications, type NotifActivity } from '@/lib/notifications';
import { isPushConfigured } from '@/lib/push';
import type { ActivityDTO } from '@/types';
import { listForRange } from '@/server/services/activity-service';
import { recordMissedForUser } from '@/server/services/missed-service';
import { sendToUser } from '@/server/services/push-service';

const stableId = (a: ActivityDTO) =>
  a.seriesId && a.occurrenceDate ? `${a.seriesId}:${a.occurrenceDate}` : a.id;

function toNotifActivity(a: ActivityDTO): NotifActivity {
  return {
    id: a.id,
    stableId: stableId(a),
    title: a.title,
    startAt: new Date(a.startAt),
    endAt: new Date(a.endAt),
    status: a.storedStatus,
    reminderMinutes: a.reminderMinutes,
    hasOpenSession: a.openSessionStartedAt !== null,
    trackedSeconds: a.trackedSeconds,
    categoryName: a.category?.name ?? null,
  };
}

/** Evaluates and delivers everything that is due for every user. Called every minute. */
export async function dispatchAll(now: Date = new Date()) {
  const result = { users: 0, due: 0, delivered: 0, skipped: 0, failed: 0 };
  if (!isPushConfigured()) return { ...result, error: 'VAPID keys are not configured' };

  const users = await prisma.user.findMany({
    where: { pushSubscriptions: { some: {} }, notificationPreference: { is: { browserEnabled: true } } },
    select: {
      id: true,
      timezone: true,
      notificationPreference: true,
      settings: { select: { timeFormat: true } },
    },
  });

  for (const user of users) {
    const prefs = user.notificationPreference;
    if (!prefs) continue;
    result.users++;
    try {
      // +/- 26h covers "today" in any timezone, plus recently-ended activities for "missed".
      await recordMissedForUser(user.id, now, 2);
      const activities = await listForRange(
        user.id,
        new Date(now.getTime() - 26 * 3_600_000),
        new Date(now.getTime() + 26 * 3_600_000),
        now,
      );
      const due = computeDueNotifications({
        now,
        tz: user.timezone,
        prefs: {
          remindersEnabled: prefs.remindersEnabled,
          morningEnabled: prefs.morningEnabled,
          morningTime: prefs.morningTime,
          summaryEnabled: prefs.summaryEnabled,
          summaryTime: prefs.summaryTime,
          missedEnabled: prefs.missedEnabled,
          hour12: user.settings?.timeFormat !== '24h',
        },
        activities: activities.map(toNotifActivity),
      });
      result.due += due.length;

      for (const n of due) {
        try {
          // The unique (userId, key) row is the lock: only one dispatcher can win it.
          await prisma.notificationLog.create({ data: { userId: user.id, key: n.key, kind: n.kind } });
        } catch (e) {
          if ((e as { code?: string }).code === 'P2002') {
            result.skipped++;
            continue;
          }
          throw e;
        }
        const report = await sendToUser(user.id, {
          title: n.title,
          body: n.body,
          url: n.url,
          tag: n.tag,
          kind: n.kind,
        });
        result.delivered += report.delivered;
        result.failed += report.failed;
        // Nothing got through and nothing was permanently dead: release the lock to retry next tick.
        if (report.delivered === 0 && report.failed > 0) {
          await prisma.notificationLog.deleteMany({ where: { userId: user.id, key: n.key } });
        }
      }
    } catch (e) {
      console.error('[notifications] dispatch failed for user', user.id, e);
    }
  }

  // Housekeeping: dedupe rows are only needed for a couple of days.
  await prisma.notificationLog.deleteMany({
    where: { sentAt: { lt: new Date(now.getTime() - 3 * 86_400_000) } },
  });
  return result;
}

export async function sendTest(userId: string) {
  if (!isPushConfigured()) {
    return { devices: 0, delivered: 0, failed: 0, expired: 0, configured: false };
  }
  const report = await sendToUser(userId, {
    title: 'Test notification',
    body: 'Push notifications are working on this device. 🎉',
    url: '/settings',
    tag: 'test',
    kind: 'TEST',
  });
  return { ...report, configured: true };
}
