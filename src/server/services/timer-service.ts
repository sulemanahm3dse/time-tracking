import { conflict } from '@/lib/errors';
import { prisma } from '@/lib/prisma';
import type { TimerAction } from '@/lib/validations/activity';
import type { ActivityDTO } from '@/types';
import { activityInclude, activityRepository } from '@/server/repositories/activity-repository';
import { sessionRepository } from '@/server/repositories/session-repository';
import { rowForWrite, toDTO } from '@/server/services/activity-service';
import { writeAudit } from '@/server/services/audit-service';

export interface PerformOptions {
  /** Replayed offline action time; never accepted from the future. */
  at?: Date;
  /** Stop whichever other activity is running instead of raising ANOTHER_ACTIVE. */
  stopOthers?: boolean;
}

/**
 * Applies a timer action. Every action is idempotent so offline replays and double-clicks are safe:
 *  start/resume -> opens a session (no-op if this activity is already running)
 *  pause/stop   -> closes the open session (no-op if none)
 *  complete     -> closes the open session and marks the activity completed
 *  cancel       -> closes the open session and marks the activity cancelled
 *  reopen       -> back to PENDING
 */
export async function perform(
  userId: string,
  activityId: string,
  action: TimerAction,
  opts: PerformOptions = {},
): Promise<ActivityDTO> {
  const real = await rowForWrite(userId, activityId); // materializes recurring occurrences
  const serverNow = Date.now();
  const at = new Date(opts.at ? Math.min(opts.at.getTime(), serverNow) : serverNow);

  await prisma.$transaction(async (tx) => {
    const activity = await tx.activity.findFirst({
      where: { id: real.id, userId },
      include: { sessions: true },
    });
    if (!activity) throw new Error('Activity vanished');
    const open = activity.sessions.find((s) => !s.endedAt) ?? null;

    switch (action) {
      case 'start':
      case 'resume': {
        if (activity.status !== 'PENDING') {
          throw conflict(
            `This activity is ${activity.status.toLowerCase()}. Reopen it to track more time.`,
            'NOT_TRACKABLE',
          );
        }
        if (open) return; // already running
        const other = await sessionRepository.findOpen(tx, userId);
        if (other) {
          if (!opts.stopOthers) {
            throw conflict(`${other.activity.title} is currently running.`, 'ANOTHER_ACTIVE', {
              activityId: other.activity.id,
              title: other.activity.title,
            });
          }
          await sessionRepository.close(tx, other, at);
        }
        await sessionRepository.open(tx, userId, activity.id, at);
        await writeAudit(tx, {
          userId,
          activityId: activity.id,
          activityTitle: activity.title,
          occurrenceDate: activity.occurrenceDate,
          action: action === 'resume' ? 'RESUMED' : 'STARTED',
        });
        return;
      }
      case 'pause':
      case 'stop': {
        if (open) {
          await sessionRepository.close(tx, open, at);
          await writeAudit(tx, {
            userId,
            activityId: activity.id,
            activityTitle: activity.title,
            occurrenceDate: activity.occurrenceDate,
            action: action === 'pause' ? 'PAUSED' : 'STOPPED',
          });
        }
        return;
      }
      case 'complete': {
        if (open) await sessionRepository.close(tx, open, at);
        if (activity.status !== 'COMPLETED') {
          await tx.activity.update({
            where: { id: activity.id },
            data: { status: 'COMPLETED', completedAt: at },
          });
          await writeAudit(tx, {
            userId,
            activityId: activity.id,
            activityTitle: activity.title,
            occurrenceDate: activity.occurrenceDate,
            action: 'COMPLETED',
          });
        }
        return;
      }
      case 'cancel': {
        if (open) await sessionRepository.close(tx, open, at);
        if (activity.status !== 'CANCELLED') {
          await tx.activity.update({ where: { id: activity.id }, data: { status: 'CANCELLED' } });
          await writeAudit(tx, {
            userId,
            activityId: activity.id,
            activityTitle: activity.title,
            occurrenceDate: activity.occurrenceDate,
            action: 'CANCELLED',
          });
        }
        return;
      }
      case 'reopen': {
        if (activity.status !== 'PENDING') {
          await tx.activity.update({
            where: { id: activity.id },
            data: { status: 'PENDING', completedAt: null },
          });
          await writeAudit(tx, {
            userId,
            activityId: activity.id,
            activityTitle: activity.title,
            occurrenceDate: activity.occurrenceDate,
            action: 'REOPENED',
          });
        }
        return;
      }
    }
  });

  const fresh = await activityRepository.findOwned(userId, real.id);
  if (!fresh) throw new Error('Activity vanished');
  return toDTO(fresh);
}

export { activityInclude };
