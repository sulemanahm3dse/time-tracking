'use client';

import { Icon } from '@iconify/react';
import { Button } from '@/components/ui/button';
import { useTimerActions } from '@/components/timer/use-timer-actions';
import type { ActivityDTO } from '@/types';

/** Start / Pause / Resume / Stop / Complete for one activity, driven by its derived status. */
export function TimerControls({
  activity,
  compact = false,
  showStop = false,
}: {
  activity: ActivityDTO;
  compact?: boolean;
  showStop?: boolean;
}) {
  const { run, pending, dialog } = useTimerActions();
  const size = compact ? 'sm' : 'default';
  const spin = pending ? <Icon icon="solar:refresh-linear" className="animate-spin" /> : null;

  let buttons: React.ReactNode;
  switch (activity.status) {
    case 'ACTIVE':
      buttons = (
        <>
          <Button size={size} variant="secondary" disabled={pending} onClick={() => run(activity, 'pause')}>
            {spin ?? <Icon icon="solar:pause-linear" />} Pause
          </Button>
          {showStop && (
            <Button size={size} variant="outline" disabled={pending} onClick={() => run(activity, 'stop')}>
              <Icon icon="solar:stop-linear" /> Stop
            </Button>
          )}
          <Button size={size} disabled={pending} onClick={() => run(activity, 'complete')}>
            <Icon icon="solar:check-read-linear" /> Complete
          </Button>
        </>
      );
      break;
    case 'PAUSED':
      buttons = (
        <>
          <Button size={size} disabled={pending} onClick={() => run(activity, 'resume')}>
            {spin ?? <Icon icon="solar:play-linear" />} Resume
          </Button>
          <Button size={size} variant="outline" disabled={pending} onClick={() => run(activity, 'complete')}>
            <Icon icon="solar:check-read-linear" /> Complete
          </Button>
        </>
      );
      break;
    case 'COMPLETED':
    case 'CANCELLED':
      buttons = (
        <Button size={size} variant="outline" disabled={pending} onClick={() => run(activity, 'reopen')}>
          {spin ?? <Icon icon="solar:restart-linear" />} Reopen
        </Button>
      );
      break;
    default: // PENDING, MISSED
      buttons = (
        <>
          <Button size={size} disabled={pending} onClick={() => run(activity, 'start')}>
            {spin ?? <Icon icon="solar:play-linear" />} Start
          </Button>
          {!compact && (
            <Button size={size} variant="outline" disabled={pending} onClick={() => run(activity, 'complete')}>
              <Icon icon="solar:check-read-linear" /> Complete
            </Button>
          )}
        </>
      );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {buttons}
      {dialog}
    </div>
  );
}
