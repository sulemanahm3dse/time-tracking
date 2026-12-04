'use client';

import { format, parseISO } from 'date-fns';
import { Icon } from '@iconify/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { STATUS_DOT } from '@/components/activities/status-badge';
import { useApp } from '@/components/app-context';
import { ActivityDialog } from '@/components/calendar/activity-dialog';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api, CHANGED_EVENT } from '@/lib/api-client';
import { formatTime } from '@/lib/format';
import {
  addDaysStr,
  eachDay,
  endOfMonthStr,
  startOfMonthStr,
  startOfWeekStr,
  toLocalDateStr,
} from '@/lib/time';
import { cn } from '@/lib/utils';
import type { ActivityDTO } from '@/types';

type View = 'day' | 'week' | 'month';

export function CalendarView({ initialDate }: { initialDate: string }) {
  const { tz, hour12, firstDayOfWeek, openAdd } = useApp();
  const [view, setView] = useState<View>('week');
  const [date, setDate] = useState(initialDate);
  const [items, setItems] = useState<ActivityDTO[] | null>(null);
  const [selected, setSelected] = useState<ActivityDTO | null>(null);

  // Visible range (month view also shows leading/trailing days of neighbouring months).
  const range = useMemo(() => {
    if (view === 'day') return { from: date, to: date };
    if (view === 'week') {
      const from = startOfWeekStr(date, firstDayOfWeek);
      return { from, to: addDaysStr(from, 6) };
    }
    const from = startOfWeekStr(startOfMonthStr(date), firstDayOfWeek);
    const lastOfMonth = endOfMonthStr(date);
    return { from, to: addDaysStr(startOfWeekStr(lastOfMonth, firstDayOfWeek), 6) };
  }, [view, date, firstDayOfWeek]);

  const load = useCallback(async () => {
    try {
      const res = await api<{ activities: ActivityDTO[] }>(`/api/activities?from=${range.from}&to=${range.to}`);
      setItems(res.activities);
      // keep the open dialog in sync after a timer action
      setSelected((cur) => (cur ? (res.activities.find((a) => a.id === cur.id) ?? null) : null));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not load the calendar');
    }
  }, [range.from, range.to]);

  useEffect(() => {
    setItems(null);
    load();
  }, [load]);
  useEffect(() => {
    window.addEventListener(CHANGED_EVENT, load);
    return () => window.removeEventListener(CHANGED_EVENT, load);
  }, [load]);

  const step = (dir: 1 | -1) => {
    if (view === 'day') setDate(addDaysStr(date, dir));
    else if (view === 'week') setDate(addDaysStr(date, 7 * dir));
    else {
      const first = startOfMonthStr(date);
      setDate(dir === 1 ? addDaysStr(endOfMonthStr(first), 1) : startOfMonthStr(addDaysStr(first, -1)));
    }
  };

  const title =
    view === 'day'
      ? format(parseISO(date), 'EEEE, MMMM d, yyyy')
      : view === 'week'
        ? `${format(parseISO(range.from), 'MMM d')} – ${format(parseISO(range.to), 'MMM d, yyyy')}`
        : format(parseISO(date), 'MMMM yyyy');

  const byDay = useMemo(() => {
    const map = new Map<string, ActivityDTO[]>();
    for (const a of items ?? []) {
      const d = toLocalDateStr(new Date(a.startAt), tz);
      map.set(d, [...(map.get(d) ?? []), a]);
    }
    return map;
  }, [items, tz]);

  const today = toLocalDateStr(new Date(), tz);
  const days = eachDay(range.from, range.to);

  const chip = (a: ActivityDTO) => (
    <button
      key={a.id}
      onClick={() => setSelected(a)}
      className={cn(
        'flex w-full items-center gap-1.5 truncate rounded-md border-l-2 bg-muted/60 px-1.5 py-1 text-left text-xs hover:bg-accent',
        a.status === 'CANCELLED' && 'line-through opacity-60',
      )}
      style={{ borderLeftColor: a.category?.color ?? 'var(--border)' }}
    >
      <span className={cn('size-1.5 shrink-0 rounded-full', STATUS_DOT[a.status])} />
      <span className="shrink-0 tabular-nums text-muted-foreground">{formatTime(a.startAt, tz, hour12)}</span>
      <span className="truncate">{a.title}</span>
    </button>
  );

  const dayHeader = (d: string) => (
    <button
      onClick={() => {
        setDate(d);
        setView('day');
      }}
      className={cn(
        'flex size-7 items-center justify-center rounded-full text-sm hover:bg-accent',
        d === today && 'bg-primary text-primary-foreground hover:bg-primary/90',
      )}
    >
      {format(parseISO(d), 'd')}
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Calendar</h1>
        <Tabs value={view} onValueChange={(v) => setView(v as View)}>
          <TabsList>
            <TabsTrigger value="day">Day</TabsTrigger>
            <TabsTrigger value="week">Week</TabsTrigger>
            <TabsTrigger value="month">Month</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => step(-1)} aria-label="Previous">
          <Icon icon="solar:alt-arrow-left-linear" />
        </Button>
        <Button variant="outline" size="icon" onClick={() => step(1)} aria-label="Next">
          <Icon icon="solar:alt-arrow-right-linear" />
        </Button>
        <Button variant="outline" onClick={() => setDate(today)}>
          Today
        </Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" className="text-base font-semibold">
              {title}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={parseISO(date)}
              defaultMonth={parseISO(date)}
              weekStartsOn={firstDayOfWeek as 0 | 1 | 2 | 3 | 4 | 5 | 6}
              onSelect={(d) => d && setDate(format(d, 'yyyy-MM-dd'))}
            />
          </PopoverContent>
        </Popover>
        <Button className="ml-auto" size="sm" onClick={() => openAdd({ date })}>
          <Icon icon="solar:add-circle-linear" /> Add
        </Button>
      </div>

      {items === null ? (
        <Skeleton className="h-96 w-full" />
      ) : view === 'day' ? (
        <Card className="gap-2 p-3">
          {(byDay.get(date) ?? []).length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No activities on this day.</p>
          ) : (
            (byDay.get(date) ?? []).map(chip)
          )}
        </Card>
      ) : (
        <div className={cn('grid gap-px overflow-hidden rounded-lg border bg-border', view === 'week' ? 'grid-cols-1 md:grid-cols-7' : 'grid-cols-7')}>
          {days.map((d) => {
            const list = byDay.get(d) ?? [];
            const outside = view === 'month' && d.slice(0, 7) !== date.slice(0, 7);
            return (
              <div
                key={d}
                className={cn('min-h-24 space-y-1 bg-card p-1.5 md:min-h-32', outside && 'bg-muted/40 text-muted-foreground')}
              >
                <div className="flex items-center justify-between">
                  {dayHeader(d)}
                  {view === 'week' && (
                    <span className="text-xs text-muted-foreground">{format(parseISO(d), 'EEE')}</span>
                  )}
                  <button
                    className="rounded p-0.5 text-muted-foreground hover:bg-accent"
                    aria-label={`Add activity on ${d}`}
                    onClick={() => openAdd({ date: d })}
                  >
                    <Icon icon="solar:add-circle-linear" className="size-3.5" />
                  </button>
                </div>
                {(view === 'week' ? list : list.slice(0, 3)).map(chip)}
                {view === 'month' && list.length > 3 && (
                  <button
                    onClick={() => {
                      setDate(d);
                      setView('day');
                    }}
                    className="px-1 text-xs text-muted-foreground hover:underline"
                  >
                    +{list.length - 3} more
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ActivityDialog activity={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
