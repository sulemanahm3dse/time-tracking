'use client';

import { format, parseISO } from 'date-fns';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { DatePickerField } from '@/components/activities/date-picker-field';
import { StatusBadge } from '@/components/activities/status-badge';
import { useApp } from '@/components/app-context';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { api, CHANGED_EVENT } from '@/lib/api-client';
import { formatDateShort, formatDuration, formatTimeRange } from '@/lib/format';
import { addDaysStr, endOfMonthStr, startOfMonthStr, startOfWeekStr } from '@/lib/time';
import type { ActivityDTO, DisplayStatus } from '@/types';

type Preset = 'today' | 'yesterday' | 'week' | 'month' | 'custom';

export function HistoryView({ today }: { today: string }) {
  const { tz, hour12, categories, firstDayOfWeek } = useApp();
  const [preset, setPreset] = useState<Preset>('week');
  const [custom, setCustom] = useState({ from: addDaysStr(today, -6), to: today });
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState<'all' | DisplayStatus>('all');
  const [items, setItems] = useState<ActivityDTO[] | null>(null);

  const range = useMemo(() => {
    switch (preset) {
      case 'today':
        return { from: today, to: today };
      case 'yesterday':
        return { from: addDaysStr(today, -1), to: addDaysStr(today, -1) };
      case 'week':
        return { from: startOfWeekStr(today, firstDayOfWeek), to: addDaysStr(startOfWeekStr(today, firstDayOfWeek), 6) };
      case 'month':
        return { from: startOfMonthStr(today), to: endOfMonthStr(today) };
      case 'custom':
        return custom.from <= custom.to ? custom : { from: custom.to, to: custom.from };
    }
  }, [preset, custom, today, firstDayOfWeek]);

  const load = useCallback(async () => {
    try {
      const res = await api<{ activities: ActivityDTO[] }>(`/api/activities?from=${range.from}&to=${range.to}`);
      setItems(res.activities);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not load history');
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

  const rows = useMemo(
    () =>
      (items ?? [])
        .filter((a) => category === 'all' || (category === 'none' ? !a.category : a.category?.id === category))
        .filter((a) => status === 'all' || a.status === status)
        .sort((a, b) => b.startAt.localeCompare(a.startAt)),
    [items, category, status],
  );
  const totalTracked = rows.reduce((s, a) => s + a.trackedSeconds, 0);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">History</h1>

      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Select value={preset} onValueChange={(v) => setPreset(v as Preset)}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="yesterday">Yesterday</SelectItem>
            <SelectItem value="week">This week</SelectItem>
            <SelectItem value="month">This month</SelectItem>
            <SelectItem value="custom">Custom range</SelectItem>
          </SelectContent>
        </Select>

        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            <SelectItem value="none">No category</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.icon} {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="PAUSED">Paused</SelectItem>
            <SelectItem value="COMPLETED">Completed</SelectItem>
            <SelectItem value="MISSED">Missed</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex items-center text-sm text-muted-foreground">
          {format(parseISO(range.from), 'MMM d')}
          {range.from !== range.to && ` – ${format(parseISO(range.to), 'MMM d, yyyy')}`}
        </div>

        {preset === 'custom' && (
          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2 lg:col-span-4">
            <DatePickerField value={custom.from} onChange={(v) => v && setCustom((c) => ({ ...c, from: v }))} />
            <DatePickerField value={custom.to} onChange={(v) => v && setCustom((c) => ({ ...c, to: v }))} />
          </div>
        )}
      </Card>

      {items === null ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card className="overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Activity</TableHead>
                <TableHead className="hidden sm:table-cell">When</TableHead>
                <TableHead className="hidden md:table-cell">Category</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Tracked</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    No activities match these filters.
                  </TableCell>
                </TableRow>
              )}
              {rows.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="max-w-48 truncate font-medium">
                    <Link href={`/activities/${encodeURIComponent(a.id)}`} className="hover:underline">
                      {a.title}
                    </Link>
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">
                    {formatDateShort(a.startAt, tz)} · {formatTimeRange(a.startAt, a.endAt, tz, hour12)}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {a.category ? (
                      <Badge variant="outline">
                        {a.category.icon} {a.category.name}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={a.status} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatDuration(a.trackedSeconds)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={4}>{rows.length} activities</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{formatDuration(totalTracked)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </Card>
      )}
    </div>
  );
}
