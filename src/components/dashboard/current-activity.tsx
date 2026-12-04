'use client';

import { Icon } from '@iconify/react';
import { useEffect, useState } from 'react';
import { useApp } from '@/components/app-context';
import { TimerClock } from '@/components/timer/timer-clock';
import { TimerControls } from '@/components/timer/timer-controls';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatClock, formatTime, formatTimeRange } from '@/lib/format';
import { readOfflineRunning, type OfflineRunning } from '@/lib/offline-queue';
import type { ActivityDTO } from '@/types';

export function CurrentActivity({ active, now }: { active: ActivityDTO | null; now: number }) {
  const { tz, hour12 } = useApp();
  const [offlineRunning, setOfflineRunning] = useState<OfflineRunning | null>(null);

  // A timer started while offline is shown from its locally stored timestamp until it syncs.
  useEffect(() => {
    setOfflineRunning(readOfflineRunning());
  }, [active, now > 0 && Math.floor(now / 5000)]);

  if (!active && offlineRunning) {
    return (
      <Card className="border-primary/40 bg-primary/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xs font-semibold tracking-widest text-primary">
            <Icon icon="solar:wi-fi-router-minimalistic-linear" className="size-4" /> TRACKING OFFLINE
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <h2 className="text-2xl font-semibold">{offlineRunning.title}</h2>
          <p className="font-mono text-4xl font-semibold tabular-nums">
            {formatClock((now - offlineRunning.startedAt) / 1000)}
          </p>
          <p className="text-sm text-muted-foreground">
            Started {formatTime(offlineRunning.startedAt, tz, hour12)}. This will sync when you’re back online.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!active) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Nothing is being tracked. Press <span className="font-medium text-foreground">Start</span> on an
          activity below.
        </CardContent>
      </Card>
    );
  }

  const firstStart = active.sessions[0]?.startedAt ?? active.startAt;
  return (
    <Card className="border-primary/40 bg-gradient-to-br from-primary/10 to-transparent">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-xs font-semibold tracking-widest text-primary">
          <Icon icon="solar:radar-2-linear" className="size-4 animate-pulse" /> CURRENTLY TRACKING
        </CardTitle>
        {active.category && (
          <Badge variant="secondary">
            {active.category.icon} {active.category.name}
          </Badge>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <h2 className="text-2xl font-semibold">{active.title}</h2>
          <p className="text-sm text-muted-foreground">
            Scheduled {formatTimeRange(active.startAt, active.endAt, tz, hour12)} · started{' '}
            {formatTime(firstStart, tz, hour12)}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Elapsed</p>
          <TimerClock sessions={active.sessions} now={now} className="text-5xl" />
        </div>
        <TimerControls activity={active} showStop />
      </CardContent>
    </Card>
  );
}
