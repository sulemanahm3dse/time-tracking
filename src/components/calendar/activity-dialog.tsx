'use client';

import { Icon } from '@iconify/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/activities/status-badge';
import { useApp } from '@/components/app-context';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { api, notifyChanged } from '@/lib/api-client';
import { formatDateLong, formatDuration, formatTimeRange } from '@/lib/format';
import { describeRule } from '@/lib/recurrence';
import type { ActivityDTO } from '@/types';

/** Details of a calendar activity with Start / Edit / Delete. */
export function ActivityDialog({
  activity,
  onClose,
}: {
  activity: ActivityDTO | null;
  onClose: () => void;
}) {
  const { tz, hour12, openEdit } = useApp();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);

  async function remove(scope: 'occurrence' | 'series') {
    if (!activity) return;
    try {
      await api(`/api/activities/${encodeURIComponent(activity.id)}?scope=${scope}`, { method: 'DELETE' });
      toast.success('Activity deleted');
      setConfirm(false);
      onClose();
      router.refresh();
      notifyChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not delete');
    }
  }

  return (
    <>
      <Dialog open={!!activity} onOpenChange={(open) => !open && onClose()}>
        <DialogContent>
          {activity && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {activity.category?.icon} {activity.title}
                </DialogTitle>
                <DialogDescription>
                  {formatDateLong(activity.startAt, tz)} · {formatTimeRange(activity.startAt, activity.endAt, tz, hour12)}
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={activity.status} />
                {activity.category && <Badge variant="outline">{activity.category.name}</Badge>}
                {activity.trackedSeconds > 0 && <Badge variant="outline">{formatDuration(activity.trackedSeconds)} tracked</Badge>}
              </div>
              {activity.recurrence && (
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Icon icon="solar:repeat-linear" className="size-4" /> {describeRule(activity.recurrence)}
                </p>
              )}
              {activity.description && <p className="text-sm">{activity.description}</p>}
              {activity.status !== 'CANCELLED' && <TimerControls activity={activity} showStop />}
              <DialogFooter className="gap-2 sm:justify-between">
                <Button variant="ghost" asChild>
                  <Link href={`/activities/${encodeURIComponent(activity.id)}`} onClick={onClose}>
                    <Icon icon="solar:square-top-down-linear" /> Open
                  </Link>
                </Button>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      onClose();
                      openEdit(activity);
                    }}
                  >
                    <Icon icon="solar:pen-linear" /> Edit
                  </Button>
                  <Button variant="outline" className="text-destructive" onClick={() => setConfirm(true)}>
                    <Icon icon="solar:trash-bin-trash-linear" /> Delete
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{activity?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {activity?.seriesId
                ? 'This is part of a recurring series. Remove just this day, or the entire series.'
                : 'Its tracked sessions are deleted too. This cannot be undone.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            {activity?.seriesId && (
              <AlertDialogAction onClick={() => remove('occurrence')}>This day only</AlertDialogAction>
            )}
            <AlertDialogAction onClick={() => remove(activity?.seriesId ? 'series' : 'occurrence')}>
              {activity?.seriesId ? 'Whole series' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
