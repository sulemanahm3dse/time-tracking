'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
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
import { ApiError, NetworkError, api, notifyChanged } from '@/lib/api-client';
import { enqueue, setOfflineRunning } from '@/lib/offline-queue';
import type { TimerAction } from '@/lib/validations/activity';
import type { ActivityDTO } from '@/types';

interface Conflict {
  activity: ActivityDTO;
  action: TimerAction;
  runningTitle: string;
}

/**
 * Sends timer actions. The server stamps the time, so the device clock never decides durations
 * while online. On a network failure the action is queued with the device time and replayed later.
 */
export function useTimerActions() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [conflict, setConflict] = useState<Conflict | null>(null);

  async function run(activity: ActivityDTO, action: TimerAction, stopOthers = false) {
    setPending(true);
    try {
      await api('/api/timer', {
        method: 'POST',
        body: { activityId: activity.id, action, stopOthers },
      });
      setConflict(null);
      router.refresh();
      notifyChanged();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'ANOTHER_ACTIVE') {
        const data = e.data as { title?: string } | undefined;
        setConflict({ activity, action, runningTitle: data?.title ?? 'Another activity' });
      } else if (e instanceof NetworkError) {
        const at = new Date().toISOString();
        enqueue({ activityId: activity.id, action, at, stopOthers: true });
        if (action === 'start' || action === 'resume') {
          setOfflineRunning({ activityId: activity.id, title: activity.title, startedAt: Date.parse(at) });
        } else {
          setOfflineRunning(null);
        }
        toast.warning('You’re offline. Saved locally — it will sync when you reconnect.');
      } else {
        toast.error(e instanceof Error ? e.message : 'Could not update the timer');
      }
    } finally {
      setPending(false);
    }
  }

  const dialog = (
    <AlertDialog open={!!conflict} onOpenChange={(open) => !open && setConflict(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{conflict?.runningTitle} is currently running.</AlertDialogTitle>
          <AlertDialogDescription>
            Stop it and start “{conflict?.activity.title}”? The time already tracked is kept.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep running</AlertDialogCancel>
          <AlertDialogAction onClick={() => conflict && run(conflict.activity, conflict.action, true)}>
            Stop it and start this
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { run, pending, dialog };
}
