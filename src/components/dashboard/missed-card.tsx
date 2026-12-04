'use client';

import { Icon } from '@iconify/react';
import { addDays, format } from 'date-fns';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { useApp } from '@/components/app-context';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { TimeSelect } from '@/components/ui/time-select';
import { api, notifyChanged } from '@/lib/api-client';
import { formatTime } from '@/lib/format';
import { toLocalDateStr, toLocalTimeStr } from '@/lib/time';
import type { ActivityDTO } from '@/types';

export function MissedCard({ missed, now }: { missed: ActivityDTO[]; now: number }) {
  const { tz, hour12 } = useApp();
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  if (missed.length === 0) return null;

  const todayStr = toLocalDateStr(new Date(now), tz);
  const tomorrowStr = toLocalDateStr(addDays(new Date(now), 1), tz);

  async function reschedule(a: ActivityDTO, date: string, startTime: string, reason?: string) {
    setBusyId(a.id);
    try {
      await api(`/api/activities/${encodeURIComponent(a.id)}/reschedule`, {
        method: 'POST',
        body: { date, startTime, reason, confirm: true },
      });
      toast.success(`Moved "${a.title}"`);
      router.refresh();
      notifyChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not reschedule');
    } finally {
      setBusyId(null);
    }
  }

  async function timerAction(a: ActivityDTO, action: 'complete' | 'cancel') {
    setBusyId(a.id);
    try {
      await api(`/api/activities/${encodeURIComponent(a.id)}/timer`, {
        method: 'POST',
        body: { action },
      });
      toast.success(action === 'complete' ? 'Marked completed' : 'Cancelled');
      router.refresh();
      notifyChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  }

  async function moveAllToToday() {
    setBulkBusy(true);
    try {
      await Promise.all(
        missed.map((a) =>
          api(`/api/activities/${encodeURIComponent(a.id)}/reschedule`, {
            method: 'POST',
            body: {
              date: todayStr,
              startTime: toLocalTimeStr(new Date(a.startAt), tz),
              confirm: true,
            },
          }),
        ),
      );
      toast.success(`Moved ${missed.length} activities to today`);
      router.refresh();
      notifyChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not move all');
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <Card className="border-destructive/30 py-4">
      <CardHeader className="flex-row items-center justify-between space-y-0 px-4 pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon icon="solar:alarm-remove-linear" className="size-4 text-destructive" />
          Missed
          <Badge variant="destructive" className="tabular-nums">
            {missed.length}
          </Badge>
        </CardTitle>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="sm" variant="outline" disabled={bulkBusy}>
              Move all to today
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Move all missed activities to today?</AlertDialogTitle>
              <AlertDialogDescription>
                This will reschedule {missed.length} missed{' '}
                {missed.length === 1 ? 'activity' : 'activities'} to today at their original
                time of day.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={moveAllToToday}>Move all</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardHeader>
      <CardContent className="space-y-3 px-4">
        {missed.map((a) => {
          const origTime = toLocalTimeStr(new Date(a.startAt), tz);
          const busy = busyId === a.id || bulkBusy;
          return (
            <div
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{a.title}</p>
                <p className="text-xs text-muted-foreground">
                  Was {toLocalDateStr(new Date(a.startAt), tz)} · {formatTime(new Date(a.startAt), tz, hour12)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => reschedule(a, todayStr, origTime)}
                >
                  Move to today
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => reschedule(a, tomorrowStr, origTime)}
                >
                  Tomorrow
                </Button>
                <PickDateTimePopover
                  defaultTime={origTime}
                  disabled={busy}
                  onConfirm={(d, t) => reschedule(a, d, t)}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => timerAction(a, 'complete')}
                >
                  Mark done anyway
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => timerAction(a, 'cancel')}
                >
                  Cancel
                </Button>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function PickDateTimePopover({
  defaultTime,
  disabled,
  onConfirm,
}: {
  defaultTime: string;
  disabled: boolean;
  onConfirm: (date: string, time: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [time, setTime] = useState(defaultTime);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline" disabled={disabled}>
          Pick date & time
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto space-y-3 p-3" align="end">
        <Calendar mode="single" selected={date} onSelect={setDate} />
        <TimeSelect value={time} onChange={setTime} />
        <Button
          size="sm"
          className="w-full"
          disabled={!date}
          onClick={() => {
            if (!date) return;
            onConfirm(format(date, 'yyyy-MM-dd'), time);
            setOpen(false);
          }}
        >
          Confirm move
        </Button>
      </PopoverContent>
    </Popover>
  );
}
