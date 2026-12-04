// In-process scheduler for reminders. setInterval here only decides *when to look*; what is due is
// computed from timestamps and deduplicated in the DB, so a missed or delayed tick never loses or
// duplicates a notification (see DEFAULT_WINDOW_MINUTES).
import { dispatchAll } from '@/server/services/notification-service';

const g = globalThis as unknown as { __ttScheduler?: ReturnType<typeof setInterval> };

export function startScheduler(intervalMs = 60_000) {
  if (g.__ttScheduler) return;
  let running = false;
  g.__ttScheduler = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await dispatchAll();
    } catch (e) {
      console.error('[scheduler] tick failed', e);
    } finally {
      running = false;
    }
  }, intervalMs);
  g.__ttScheduler.unref?.();
  console.log('[scheduler] reminder scheduler started');
}
