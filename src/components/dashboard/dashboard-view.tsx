'use client';

import { Timeline } from '@/components/activities/timeline';
import { useApp } from '@/components/app-context';
import { CurrentActivity } from '@/components/dashboard/current-activity';
import { MissedCard } from '@/components/dashboard/missed-card';
import { StatCard } from '@/components/dashboard/stat-card';
import { StudyNotes } from '@/components/dashboard/study-notes';
import { StudyTimer } from '@/components/dashboard/study-timer';
import { TodayChart } from '@/components/dashboard/today-chart';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useServerNow } from '@/hooks/use-server-now';
import { formatDateLong, formatDuration, formatTime, greetingFor, localHour } from '@/lib/format';
import { totalSeconds } from '@/lib/timer';
import type { ActivityDTO } from '@/types';

export function DashboardView({
  activities,
  missed = [],
  active,
  serverNow,
  name,
}: {
  activities: ActivityDTO[];
  missed?: ActivityDTO[];
  active: ActivityDTO | null;
  serverNow: string;
  name: string | null;
}) {
  const { tz, hour12 } = useApp();
  const now = useServerNow(serverNow);

  const live = activities.filter((a) => a.status !== 'CANCELLED');
  const trackedSeconds =
    live.reduce((sum, a) => sum + totalSeconds(a.sessions, now), 0) +
    (active && !live.some((a) => a.id === active.id) ? totalSeconds(active.sessions, now) : 0);
  const plannedSeconds = live.reduce((s, a) => s + (Date.parse(a.endAt) - Date.parse(a.startAt)) / 1000, 0);
  const completed = live.filter((a) => a.status === 'COMPLETED').length;
  const pending = live.filter((a) => a.status !== 'COMPLETED').length;
  const productivity = plannedSeconds > 0 ? Math.min(100, Math.round((trackedSeconds / plannedSeconds) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
            {greetingFor(localHour(now, tz))}
            {name ? `, ${name.split(' ')[0]}` : ''}
          </h1>
          <p className="text-muted-foreground">{formatDateLong(now, tz)}</p>
        </div>
        <p className="font-mono text-2xl tabular-nums text-muted-foreground" suppressHydrationWarning>
          {formatTime(now, tz, hour12)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Tracked"
          value={formatDuration(trackedSeconds)}
          icon="solar:clock-circle-linear"
          tone="bg-primary/10 text-primary"
        />
        <StatCard
          label="Planned"
          value={formatDuration(plannedSeconds)}
          icon="solar:hourglass-linear"
          tone="bg-sky-500/10 text-sky-600 dark:text-sky-400"
        />
        <StatCard
          label="Completed"
          value={`${completed} / ${live.length}`}
          icon="solar:check-circle-linear"
          tone="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
        />
        <StatCard
          label="Pending"
          value={String(pending)}
          icon="solar:target-linear"
          tone="bg-amber-500/10 text-amber-600 dark:text-amber-400"
        />
      </div>

      <Card className="py-4">
        <CardContent className="space-y-2 px-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Daily Productivity</span>
            <span className="tabular-nums text-muted-foreground">{productivity}% of planned time tracked</span>
          </div>
          <Progress value={productivity} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <MissedCard missed={missed} now={now} />
          <CurrentActivity active={active} now={now} />
          <TodayChart activities={live} now={now} />
        </div>
        <div className="space-y-4 lg:col-span-5">
          <StudyTimer />
          <StudyNotes />
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Today’s timeline</h2>
        <Timeline activities={activities} now={now} />
      </section>
    </div>
  );
}
