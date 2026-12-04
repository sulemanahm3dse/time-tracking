import { eachDay, toLocalDateStr } from '@/lib/time';
import type { DayStats, StatsDTO } from '@/types';
import { listForDays } from '@/server/services/activity-service';
import { getTimezone } from '@/server/services/user-context';

/**
 * Statistics over an inclusive range of local days. Time is attributed to the local day the
 * activity was scheduled on (keeps "planned vs tracked" comparable per day).
 */
export async function getStats(userId: string, from: string, to: string): Promise<StatsDTO> {
  const tz = await getTimezone(userId);
  const activities = await listForDays(userId, from, to);

  const byDay = new Map<string, DayStats>(
    eachDay(from, to).map((date) => [
      date,
      { date, trackedSeconds: 0, plannedSeconds: 0, completed: 0, missed: 0, total: 0 },
    ]),
  );
  const cats = new Map<string, { name: string; icon: string; color: string; seconds: number }>();

  for (const a of activities) {
    const day = byDay.get(toLocalDateStr(new Date(a.startAt), tz));
    if (!day || a.status === 'CANCELLED') continue;
    day.total += 1;
    day.trackedSeconds += a.trackedSeconds;
    day.plannedSeconds += Math.max(0, (Date.parse(a.endAt) - Date.parse(a.startAt)) / 1000);
    if (a.status === 'COMPLETED') day.completed += 1;
    if (a.status === 'MISSED') day.missed += 1;

    const key = a.category?.id ?? 'none';
    const entry = cats.get(key) ?? {
      name: a.category?.name ?? 'Uncategorized',
      icon: a.category?.icon ?? '📌',
      color: a.category?.color ?? '#94a3b8',
      seconds: 0,
    };
    entry.seconds += a.trackedSeconds;
    cats.set(key, entry);
  }

  const days = [...byDay.values()];
  const sum = (f: (d: DayStats) => number) => days.reduce((s, d) => s + f(d), 0);
  const total = sum((d) => d.total);
  const completed = sum((d) => d.completed);
  const tracked = sum((d) => d.trackedSeconds);
  const best = [...days].sort((a, b) => b.trackedSeconds - a.trackedSeconds)[0];
  const categories = [...cats.values()].filter((c) => c.seconds > 0).sort((a, b) => b.seconds - a.seconds);

  return {
    from,
    to,
    days,
    totals: {
      trackedSeconds: tracked,
      plannedSeconds: sum((d) => d.plannedSeconds),
      completed,
      missed: sum((d) => d.missed),
      total,
      completionRate: total ? Math.round((completed / total) * 100) : 0,
      averageDailyTrackedSeconds: days.length ? tracked / days.length : 0,
    },
    mostProductiveDay: best && best.trackedSeconds > 0 ? { date: best.date, trackedSeconds: best.trackedSeconds } : null,
    topCategory: categories[0]
      ? { name: categories[0].name, icon: categories[0].icon, seconds: categories[0].seconds }
      : null,
    categories,
  };
}
