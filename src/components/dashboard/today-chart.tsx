'use client';

import { Icon } from '@iconify/react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatDuration } from '@/lib/format';
import { totalSeconds } from '@/lib/timer';
import type { ActivityDTO } from '@/types';

/** Clean shadcn/ui Progress breakdown comparing planned vs. tracked time for today's activities. */
export function TodayChart({ activities, now }: { activities: ActivityDTO[]; now: number }) {
  const items = activities.slice(0, 6).map((a) => {
    const planned = Math.max(0, (Date.parse(a.endAt) - Date.parse(a.startAt)) / 1000);
    const tracked = totalSeconds(a.sessions, now);
    const pct = planned > 0 ? Math.min(100, Math.round((tracked / planned) * 100)) : 0;
    return { id: a.id, title: a.title, planned, tracked, pct };
  });

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="flex-row items-center justify-between space-y-0 px-4 pb-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon icon="solar:chart-2-linear" className="size-4 text-primary" />
          Today’s Overview
        </CardTitle>
        <Badge variant="secondary" className="tabular-nums">
          {items.length} {items.length === 1 ? 'activity' : 'activities'}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3.5 px-4">
        {items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Add an activity to see your planned vs. tracked progress.
          </p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate font-medium">{item.title}</span>
                <span className="shrink-0 tabular-nums text-xs text-muted-foreground">
                  {formatDuration(item.tracked)} / {formatDuration(item.planned)} ({item.pct}%)
                </span>
              </div>
              <Progress value={item.pct} />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
