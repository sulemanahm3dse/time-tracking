// Offline handling for timer actions. When a request fails with a *network* error the action is
// saved with its real timestamp and replayed (in order) once connectivity returns. The server
// accepts `at` (clamped to "now") and every timer action is idempotent, so replays are safe.
import { ApiError, NetworkError, api } from '@/lib/api-client';

const QUEUE_KEY = 'tt.offline.queue.v1';
const RUNNING_KEY = 'tt.offline.running.v1';

export interface QueuedAction {
  activityId: string;
  action: string;
  at: string; // ISO timestamp from the device clock when the user acted
  stopOthers?: boolean;
}

export interface OfflineRunning {
  activityId: string;
  title: string;
  startedAt: number; // epoch ms
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: nothing more we can do */
  }
}

export const readQueue = () => read<QueuedAction[]>(QUEUE_KEY, []);
export const enqueue = (item: QueuedAction) => write(QUEUE_KEY, [...readQueue(), item]);
export const readOfflineRunning = () => read<OfflineRunning | null>(RUNNING_KEY, null);
export const setOfflineRunning = (v: OfflineRunning | null) => write(RUNNING_KEY, v);

/** Replays queued actions in order. Stops at the first network failure. Returns how many synced. */
export async function flushQueue(): Promise<{ synced: number; dropped: number; remaining: number }> {
  const queue = readQueue();
  let synced = 0;
  let dropped = 0;
  const rest = [...queue];
  while (rest.length) {
    const item = rest[0];
    try {
      await api('/api/timer', { method: 'POST', body: { ...item, stopOthers: item.stopOthers ?? true } });
      synced++;
    } catch (e) {
      if (e instanceof NetworkError) break;
      if (e instanceof ApiError && e.status === 401) break;
      dropped++; // a 4xx the server will never accept (e.g. activity deleted): don't block the queue
    }
    rest.shift();
  }
  write(QUEUE_KEY, rest.length ? rest : null);
  if (rest.length === 0) setOfflineRunning(null);
  return { synced, dropped, remaining: rest.length };
}
