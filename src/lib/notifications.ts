// Pure notification scheduling: given "now" and the day's activities, decide what is due.
// Deduplication (NotificationLog) and delivery live in server/services/notification-service.ts.
import { formatDuration, formatTime, formatTimeRange } from '@/lib/format';
import { toLocalDateStr, zonedDateTime } from '@/lib/time';

export type NotificationKind = 'REMINDER' | 'MORNING' | 'SUMMARY' | 'MISSED';

export interface DueNotification {
  key: string;
  kind: NotificationKind;
  title: string;
  body: string;
  url: string;
  tag: string;
}

export interface NotifActivity {
  id: string;
  /** Stable across virtual -> materialized occurrences, so reminders are never duplicated. */
  stableId: string;
  title: string;
  startAt: Date;
  endAt: Date;
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  reminderMinutes: number | null;
  hasOpenSession: boolean;
  trackedSeconds: number;
  categoryName: string | null;
}

export interface NotifPrefs {
  remindersEnabled: boolean;
  morningEnabled: boolean;
  morningTime: string; // "HH:mm" local
  summaryEnabled: boolean;
  summaryTime: string; // "HH:mm" local
  missedEnabled: boolean;
  hour12: boolean;
}

export const DEFAULT_WINDOW_MINUTES = 15;
const MISSED_WINDOW_MINUTES = 60;

const activityUrl = (a: NotifActivity) => `/activities/${encodeURIComponent(a.id)}`;

export function computeDueNotifications(input: {
  now: Date;
  tz: string;
  prefs: NotifPrefs;
  activities: NotifActivity[];
  windowMinutes?: number;
}): DueNotification[] {
  const { now, tz, prefs, activities } = input;
  const win = (input.windowMinutes ?? DEFAULT_WINDOW_MINUTES) * 60_000;
  const nowMs = now.getTime();
  const out: DueNotification[] = [];
  const range = (a: NotifActivity) => formatTimeRange(a.startAt, a.endAt, tz, prefs.hour12);

  for (const a of activities) {
    const live = a.status === 'PENDING';

    if (prefs.remindersEnabled && live && !a.hasOpenSession && a.reminderMinutes != null) {
      const at = a.startAt.getTime() - a.reminderMinutes * 60_000;
      if (at <= nowMs && nowMs - at <= win && nowMs < a.endAt.getTime()) {
        const minsLeft = Math.max(0, Math.round((a.startAt.getTime() - nowMs) / 60_000));
        out.push({
          key: `reminder:${a.stableId}:${a.startAt.toISOString()}`,
          kind: 'REMINDER',
          title: 'Upcoming Activity',
          body: `${a.title} ${minsLeft > 0 ? `starts in ${minsLeft} minute${minsLeft === 1 ? '' : 's'}` : 'starts now'}.\n${range(a)}`,
          url: activityUrl(a),
          tag: `reminder-${a.stableId}`,
        });
      }
    }

    if (prefs.missedEnabled && live && !a.hasOpenSession) {
      const sinceEnd = nowMs - a.endAt.getTime();
      if (sinceEnd >= 0 && sinceEnd <= MISSED_WINDOW_MINUTES * 60_000) {
        out.push({
          key: `missed:${a.stableId}:${a.startAt.toISOString()}`,
          kind: 'MISSED',
          title: 'Missed Activity',
          body: `${a.title} was scheduled for\n${range(a)}.\n\nDid you complete this activity?`,
          url: activityUrl(a),
          tag: `missed-${a.stableId}`,
        });
      }
    }
  }

  const today = toLocalDateStr(now, tz);
  const todays = activities
    .filter((a) => a.status !== 'CANCELLED' && toLocalDateStr(a.startAt, tz) === today)
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());

  if (prefs.morningEnabled && todays.length > 0) {
    const at = zonedDateTime(today, prefs.morningTime, tz).getTime();
    if (at <= nowMs && nowMs - at <= win) {
      const first = todays[0];
      const n = todays.length;
      out.push({
        key: `morning:${today}`,
        kind: 'MORNING',
        title: 'Good morning 👋',
        body: `You have ${n} activit${n === 1 ? 'y' : 'ies'} scheduled today.\n\nFirst activity:\n${first.title} at ${formatTime(first.startAt, tz, prefs.hour12)}.`,
        url: '/dashboard',
        tag: 'morning',
      });
    }
  }

  if (prefs.summaryEnabled) {
    const at = zonedDateTime(today, prefs.summaryTime, tz).getTime();
    if (at <= nowMs && nowMs - at <= win) {
      const tracked = todays.reduce((s, a) => s + a.trackedSeconds, 0);
      const completed = todays.filter((a) => a.status === 'COMPLETED').length;
      const pending = todays.filter((a) => a.status === 'PENDING').length;
      const byCategory = new Map<string, number>();
      for (const a of todays) {
        const name = a.categoryName ?? 'Uncategorized';
        byCategory.set(name, (byCategory.get(name) ?? 0) + a.trackedSeconds);
      }
      const top = [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0];
      const lines = [
        `Tracked: ${formatDuration(tracked)}`,
        `Completed: ${completed}`,
        `Pending: ${pending}`,
      ];
      if (top && top[1] > 0) lines.push(`Most time spent: ${top[0]} — ${formatDuration(top[1])}`);
      out.push({
        key: `summary:${today}`,
        kind: 'SUMMARY',
        title: 'Daily Activity Summary',
        body: lines.join('\n'),
        url: '/statistics',
        tag: 'summary',
      });
    }
  }

  return out;
}
