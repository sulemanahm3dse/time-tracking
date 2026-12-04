'use client';

import { Icon } from '@iconify/react';
import { useEffect, useState } from 'react';
import { useApp } from '@/components/app-context';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api-client';
import { formatDateShort, formatTime } from '@/lib/format';
import type { AuditAction, AuditLogDTO } from '@/types';

const ACTION_META: Record<AuditAction, { icon: string; label: string }> = {
  CREATED: { icon: 'solar:add-circle-linear', label: 'Created' },
  UPDATED: { icon: 'solar:pen-linear', label: 'Updated' },
  TIME_CHANGED: { icon: 'solar:clock-circle-linear', label: 'Time changed' },
  MISSED: { icon: 'solar:alarm-remove-linear', label: 'Missed' },
  RESCHEDULED: { icon: 'solar:calendar-mark-linear', label: 'Rescheduled' },
  STARTED: { icon: 'solar:play-linear', label: 'Started' },
  PAUSED: { icon: 'solar:pause-linear', label: 'Paused' },
  RESUMED: { icon: 'solar:play-linear', label: 'Resumed' },
  STOPPED: { icon: 'solar:stop-linear', label: 'Stopped' },
  COMPLETED: { icon: 'solar:check-circle-linear', label: 'Completed' },
  CANCELLED: { icon: 'solar:forbidden-circle-linear', label: 'Cancelled' },
  REOPENED: { icon: 'solar:restart-linear', label: 'Reopened' },
  DELETED: { icon: 'solar:trash-bin-trash-linear', label: 'Deleted' },
};

export function describeAuditEntry(entry: AuditLogDTO, tz: string, hour12: boolean): string {
  const fmt = (iso: unknown) => {
    if (typeof iso !== 'string') return '';
    const d = new Date(iso);
    return `${formatDateShort(d, tz)} ${formatTime(d, tz, hour12)}`;
  };
  if (entry.action === 'RESCHEDULED' || entry.action === 'TIME_CHANGED') {
    const from = fmt(entry.before?.startAt);
    const to = fmt(entry.after?.startAt);
    const base = from && to ? `Moved from ${from} to ${to}` : ACTION_META[entry.action].label;
    return entry.reason ? `${base} — reason: ${entry.reason}` : base;
  }
  return entry.reason
    ? `${ACTION_META[entry.action].label} — ${entry.reason}`
    : ACTION_META[entry.action].label;
}

export function ActivityAuditTimeline({ activityId }: { activityId: string }) {
  const { tz, hour12 } = useApp();
  const [logs, setLogs] = useState<AuditLogDTO[]>([]);

  useEffect(() => {
    api<AuditLogDTO[]>(`/api/activities/${encodeURIComponent(activityId)}/audit`)
      .then(setLogs)
      .catch(() => setLogs([]));
  }, [activityId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Activity history</CardTitle>
      </CardHeader>
      <CardContent>
        {logs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No audit events recorded yet.</p>
        ) : (
          <ul className="space-y-3">
            {logs.map((entry) => {
              const meta = ACTION_META[entry.action];
              const when = new Date(entry.createdAt);
              return (
                <li key={entry.id} className="flex items-start justify-between gap-3 text-sm">
                  <div className="flex items-start gap-2.5">
                    <Icon icon={meta.icon} className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <span>{describeAuditEntry(entry, tz, hour12)}</span>
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {formatDateShort(when, tz)} · {formatTime(when, tz, hour12)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
