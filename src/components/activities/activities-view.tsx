'use client';

import { Icon } from '@iconify/react';
import Link from 'next/link';
import { StatusBadge } from '@/components/activities/status-badge';
import { useApp } from '@/components/app-context';
import { TimerControls } from '@/components/timer/timer-controls';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatDateShort, formatTimeRange } from '@/lib/format';
import { describeRule } from '@/lib/recurrence';
import { toLocalDateStr } from '@/lib/time';
import type { ActivityDTO } from '@/types';

export function ActivitiesView({
  upcoming,
  series,
}: {
  upcoming: ActivityDTO[];
  series: ActivityDTO[];
  today: string;
}) {
  const { tz, hour12, openAdd, openEdit } = useApp();

  const byDay = new Map<string, ActivityDTO[]>();
  for (const a of upcoming) {
    const day = toLocalDateStr(new Date(a.startAt), tz);
    byDay.set(day, [...(byDay.get(day) ?? []), a]);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Activities</h1>
        <Button onClick={() => openAdd()}>
          <Icon icon="solar:add-circle-linear" /> Add Activity
        </Button>
      </div>

      <Tabs defaultValue="upcoming">
        <TabsList>
          <TabsTrigger value="upcoming">Next 7 days</TabsTrigger>
          <TabsTrigger value="series">Recurring ({series.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="space-y-6">
          {byDay.size === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">Nothing scheduled this week.</p>
          )}
          {[...byDay.entries()].map(([day, items]) => (
            <section key={day} className="space-y-2">
              <h2 className="text-sm font-semibold text-muted-foreground">
                {formatDateShort(items[0].startAt, tz)}
              </h2>
              {items.map((a) => (
                <Card key={a.id} className="gap-2 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/activities/${encodeURIComponent(a.id)}`} className="font-medium hover:underline">
                        {a.category?.icon} {a.title}
                      </Link>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        {formatTimeRange(a.startAt, a.endAt, tz, hour12)}
                        {a.seriesId && <Icon icon="solar:repeat-linear" className="size-3" />}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={a.status} />
                      <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => openEdit(a)}>
                        <Icon icon="solar:pen-linear" />
                      </Button>
                    </div>
                  </div>
                  {a.status !== 'CANCELLED' && <TimerControls activity={a} compact />}
                </Card>
              ))}
            </section>
          ))}
        </TabsContent>

        <TabsContent value="series" className="space-y-3">
          {series.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No recurring activities yet. Set “Repeat” when adding one.
            </p>
          )}
          {series.map((s) => (
            <Card key={s.id}>
              <CardHeader className="flex-row items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    {s.category?.icon} {s.title}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {s.recurrence && describeRule(s.recurrence)} · {formatTimeRange(s.startAt, s.endAt, tz, hour12)}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => openEdit(s, 'series')}>
                  <Icon icon="solar:pen-linear" /> Edit
                </Button>
              </CardHeader>
              {s.recurrence?.until && (
                <CardContent>
                  <Badge variant="outline">until {s.recurrence.until}</Badge>
                </CardContent>
              )}
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
