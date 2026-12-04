'use client';

import { Icon } from '@iconify/react';
import Link from 'next/link';
import { Fragment } from 'react';
import { STATUS_DOT, StatusBadge } from '@/components/activities/status-badge';
import { useApp } from '@/components/app-context';
import { TimerControls } from '@/components/timer/timer-controls';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatDuration, formatTime, formatTimeRange, localHour } from '@/lib/format';
import { totalSeconds } from '@/lib/timer';
import { cn } from '@/lib/utils';
import type { ActivityDTO } from '@/types';

/** Vertical day timeline: hour markers, a "now" line, and one card per activity. */
export function Timeline({ activities, now }: { activities: ActivityDTO[]; now: number }) {
  const { tz, hour12 } = useApp();

  if (activities.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
        <Icon icon="solar:clock-circle-linear" className="size-8 opacity-50" />
        <p className="text-sm">Nothing scheduled. Use “Add Activity” to plan your day.</p>
      </div>
    );
  }

  const sorted = [...activities].sort((a, b) => a.startAt.localeCompare(b.startAt));
  const firstFutureIndex = sorted.findIndex((a) => Date.parse(a.startAt) > now);
  let lastHour = -1;

  return (
    <ol className="relative">
      {sorted.map((a, i) => {
        const hour = localHour(a.startAt, tz);
        const showHour = hour !== lastHour;
        lastHour = hour;
        const showNow = i === firstFutureIndex || (firstFutureIndex === -1 && i === sorted.length - 1 && false);
        const tracked = totalSeconds(a.sessions, now);
        const dimmed = a.status === 'CANCELLED' || a.status === 'COMPLETED';

        return (
          <Fragment key={a.id}>
            {showNow && <NowMarker label={formatTime(now, tz, hour12)} />}
            <li className="grid grid-cols-[4.5rem_1rem_1fr] gap-x-3">
              <div className="pt-4 text-right text-xs tabular-nums text-muted-foreground">
                {showHour ? formatTime(a.startAt, tz, hour12) : ''}
              </div>
              <div className="relative flex justify-center">
                <Separator orientation="vertical" className="absolute inset-y-0" />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className={cn('relative z-10 mt-5 size-3 rounded-full ring-4 ring-background', STATUS_DOT[a.status])} />
                  </TooltipTrigger>
                  <TooltipContent>
                    {a.title} · {formatTimeRange(a.startAt, a.endAt, tz, hour12)}
                  </TooltipContent>
                </Tooltip>
              </div>
              <Card
                className={cn(
                  'my-1.5 gap-2 border-l-4 p-3',
                  a.status === 'ACTIVE' && 'ring-2 ring-primary/40',
                  dimmed && 'opacity-70',
                )}
                style={{ borderLeftColor: a.category?.color ?? 'var(--border)' }}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/activities/${encodeURIComponent(a.id)}`}
                      className={cn('block truncate font-medium hover:underline', a.status === 'CANCELLED' && 'line-through')}
                    >
                      {a.category?.icon} {a.title}
                    </Link>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      {formatTimeRange(a.startAt, a.endAt, tz, hour12)}
                      {a.seriesId && <Icon icon="solar:repeat-linear" className="size-3" aria-label="Recurring" />}
                      {tracked > 0 && <span>· tracked {formatDuration(tracked)}</span>}
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
                {a.status !== 'CANCELLED' && <TimerControls activity={a} compact />}
              </Card>
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}

function NowMarker({ label }: { label: string }) {
  return (
    <li className="grid grid-cols-[4.5rem_1rem_1fr] items-center gap-x-3 py-1" aria-label="Current time">
      <span className="text-right text-xs font-medium tabular-nums text-primary">{label}</span>
      <span className="size-2.5 justify-self-center rounded-full bg-primary" />
      <span className="h-px bg-primary/60" />
    </li>
  );
}
