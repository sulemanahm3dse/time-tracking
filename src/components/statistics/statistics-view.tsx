'use client';

import { Icon } from '@iconify/react';
import { format, parseISO } from 'date-fns';
import { CategoryIcon } from '@/components/categories/category-icon';
import { StatCard } from '@/components/dashboard/stat-card';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatDuration } from '@/lib/format';
import type { StatsDTO } from '@/types';

export function StatisticsView({ today, week }: { today: StatsDTO; week: StatsDTO }) {
  const t = today.totals;
  const w = week.totals;
  const maxDaySeconds = Math.max(
    1,
    ...week.days.map((d) => Math.max(d.plannedSeconds, d.trackedSeconds)),
  );
  const totalCatSeconds = Math.max(
    1,
    week.categories.reduce((sum, c) => sum + c.seconds, 0),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Statistics</h1>
        <p className="text-sm text-muted-foreground">Your daily and weekly time tracking breakdown.</p>
      </div>

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Today</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard
            label="Tracked"
            value={formatDuration(t.trackedSeconds)}
            icon="solar:clock-circle-linear"
            tone="bg-primary/10 text-primary"
          />
          <StatCard
            label="Planned"
            value={formatDuration(t.plannedSeconds)}
            icon="solar:hourglass-linear"
            tone="bg-sky-500/10 text-sky-600 dark:text-sky-400"
          />
          <Card className="py-4">
            <CardContent className="space-y-2 px-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Completion</span>
                <span className="font-semibold tabular-nums">{t.completionRate}%</span>
              </div>
              <Progress value={t.completionRate} />
              <p className="text-xs text-muted-foreground">
                {t.completed} of {t.total} activities
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-base font-semibold">This week</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            label="Total tracked"
            value={formatDuration(w.trackedSeconds)}
            icon="solar:clock-circle-linear"
            tone="bg-primary/10 text-primary"
          />
          <StatCard
            label="Average per day"
            value={formatDuration(w.averageDailyTrackedSeconds)}
            icon="solar:chart-2-linear"
            tone="bg-violet-500/10 text-violet-600 dark:text-violet-400"
          />
          <StatCard
            label="Most productive day"
            value={
              week.mostProductiveDay
                ? `${format(parseISO(week.mostProductiveDay.date), 'EEE')} · ${formatDuration(week.mostProductiveDay.trackedSeconds)}`
                : '—'
            }
            icon="solar:cup-star-linear"
            tone="bg-amber-500/10 text-amber-600 dark:text-amber-400"
          />
          <StatCard
            label="Top category"
            value={week.topCategory ? week.topCategory.name : '—'}
            icon={week.topCategory?.icon ?? 'solar:tag-linear'}
            tone="bg-sky-500/10 text-sky-600 dark:text-sky-400"
          />
          <StatCard
            label="Completed"
            value={String(w.completed)}
            icon="solar:check-circle-linear"
            tone="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          />
          <StatCard
            label="Missed"
            value={String(w.missed)}
            icon="solar:alarm-remove-linear"
            tone="bg-rose-500/10 text-rose-600 dark:text-rose-400"
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="gap-3 py-4">
            <CardHeader className="flex-row items-center justify-between space-y-0 px-4 pb-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <Icon icon="solar:calendar-linear" className="size-4 text-primary" />
                Daily Planned vs. Tracked
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 px-4">
              {week.days.map((d) => {
                const pct = Math.round((d.trackedSeconds / maxDaySeconds) * 100);
                return (
                  <div key={d.date} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{format(parseISO(d.date), 'EEE')}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {formatDuration(d.trackedSeconds)} / {formatDuration(d.plannedSeconds)}
                      </span>
                    </div>
                    <Progress value={pct} />
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card className="gap-3 py-4">
            <CardHeader className="flex-row items-center justify-between space-y-0 px-4 pb-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <Icon icon="solar:pie-chart-2-linear" className="size-4 text-primary" />
                Time by Category
              </CardTitle>
              <Badge variant="secondary" className="tabular-nums">
                {week.categories.length}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3 px-4">
              {week.categories.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No tracked time yet this week.
                </p>
              ) : (
                week.categories.map((c) => {
                  const pct = Math.round((c.seconds / totalCatSeconds) * 100);
                  return (
                    <div key={c.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <CategoryIcon icon={c.icon} className="size-3.5" />
                          {c.name}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {formatDuration(c.seconds)} ({pct}%)
                        </span>
                      </div>
                      <Progress value={pct} />
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
