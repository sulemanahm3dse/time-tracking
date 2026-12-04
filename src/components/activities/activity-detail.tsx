'use client';

import { Icon } from '@iconify/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { CategoryIcon } from '@/components/categories/category-icon';
import { ActivityAuditTimeline } from '@/components/activities/activity-audit-timeline';
import { PriorityIcon } from '@/components/activities/priority-icon';
import { StatusBadge } from '@/components/activities/status-badge';
import { useApp } from '@/components/app-context';
import { TimerClock } from '@/components/timer/timer-clock';
import { TimerControls } from '@/components/timer/timer-controls';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { useServerNow } from '@/hooks/use-server-now';
import { api, notifyChanged } from '@/lib/api-client';
import { formatDateLong, formatDateShort, formatDuration, formatTime, formatTimeRange } from '@/lib/format';
import { describeRule } from '@/lib/recurrence';
import { sessionSeconds, totalSeconds } from '@/lib/timer';
import type { ActivityDTO } from '@/types';

export function ActivityDetail({ activity, serverNow }: { activity: ActivityDTO; serverNow: string }) {
  const { tz, hour12, openEdit } = useApp();
  const router = useRouter();
  const now = useServerNow(serverNow, activity.status === 'ACTIVE');
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function remove(scope: 'occurrence' | 'series') {
    try {
      await api(`/api/activities/${encodeURIComponent(activity.id)}?scope=${scope}`, { method: 'DELETE' });
      toast.success('Activity deleted');
      notifyChanged();
      router.replace('/dashboard');
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not delete');
    }
  }

  const total = totalSeconds(activity.sessions, now);
  const planned = (Date.parse(activity.endAt) - Date.parse(activity.startAt)) / 1000;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/dashboard">
          <Icon icon="solar:arrow-left-linear" /> Back
        </Link>
      </Button>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={activity.status} />
          {activity.category && (
            <Badge variant="outline">
              <CategoryIcon icon={activity.category.icon} className="size-3.5" /> {activity.category.name}
            </Badge>
          )}
          <Badge variant="outline" className="gap-1">
            <PriorityIcon priority={activity.priority} className="size-3.5" />
            {activity.priority.toLowerCase()} priority
          </Badge>
          {activity.rescheduleCount > 0 && activity.originalStartAt && (
            <Badge variant="secondary" className="gap-1">
              <Icon icon="solar:calendar-mark-linear" className="size-3.5" />
              Rescheduled ×{activity.rescheduleCount} · originally{' '}
              {formatDateShort(new Date(activity.originalStartAt), tz)}{' '}
              {formatTime(new Date(activity.originalStartAt), tz, hour12)}
            </Badge>
          )}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{activity.title}</h1>
        <p className="text-muted-foreground">
          {formatDateLong(activity.startAt, tz)} · {formatTimeRange(activity.startAt, activity.endAt, tz, hour12)}
        </p>
        {activity.recurrence && (
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Icon icon="solar:repeat-linear" className="size-4" /> {describeRule(activity.recurrence)}
          </p>
        )}
        {activity.description && <p className="pt-1">{activity.description}</p>}
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Total tracked</p>
              <TimerClock sessions={activity.sessions} now={now} />
            </div>
            <div className="text-right text-sm text-muted-foreground">
              Planned {formatDuration(planned)}
              {activity.estimatedMinutes ? ` · est. ${activity.estimatedMinutes}m` : ''}
            </div>
          </div>
          {activity.status !== 'CANCELLED' && <TimerControls activity={activity} showStop />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sessions</CardTitle>
        </CardHeader>
        <CardContent>
          {activity.sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tracking sessions yet.</p>
          ) : (
            <ol className="space-y-3">
              {activity.sessions.map((s, i) => (
                <li key={s.id} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium">Session {i + 1}</p>
                    <p className="text-muted-foreground">
                      {formatTime(s.startedAt, tz, hour12)} →{' '}
                      {s.endedAt ? formatTime(s.endedAt, tz, hour12) : 'running'}
                    </p>
                  </div>
                  <span className="tabular-nums">
                    {formatDuration(sessionSeconds(s, now))}
                    {!s.endedAt && <Badge className="ml-2">live</Badge>}
                  </span>
                </li>
              ))}
              <Separator />
              <li className="flex items-center justify-between font-medium">
                <span>Total</span>
                <span className="tabular-nums">{formatDuration(total)}</span>
              </li>
            </ol>
          )}
        </CardContent>
      </Card>

      {activity.notes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notes</CardTitle>
          </CardHeader>
          <CardContent className="whitespace-pre-wrap text-sm">{activity.notes}</CardContent>
        </Card>
      )}

      <ActivityAuditTimeline activityId={activity.id} />

      <div className="flex gap-2">
        <Button variant="outline" onClick={() => openEdit(activity)}>
          <Icon icon="solar:pen-linear" /> Edit
        </Button>
        <Button variant="outline" className="text-destructive" onClick={() => setConfirmDelete(true)}>
          <Icon icon="solar:trash-bin-trash-linear" /> Delete
        </Button>
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{activity.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {activity.seriesId
                ? 'This is part of a recurring series. Remove just this day, or the entire series.'
                : 'This also deletes its tracked sessions. This cannot be undone.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            {activity.seriesId && (
              <AlertDialogAction variant="outline" onClick={() => remove('occurrence')}>
                This day only
              </AlertDialogAction>
            )}
            <AlertDialogAction onClick={() => remove(activity.seriesId ? 'series' : 'occurrence')}>
              {activity.seriesId ? 'Whole series' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
