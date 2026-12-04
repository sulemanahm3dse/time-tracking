import { AppError, conflict } from '@/lib/errors';
import { prisma } from '@/lib/prisma';
import { zonedDateTime } from '@/lib/time';
import type { ActivityDTO } from '@/types';
import { activityInclude, activityRepository } from '@/server/repositories/activity-repository';
import { sessionRepository } from '@/server/repositories/session-repository';
import { rowForWrite, toDTO } from '@/server/services/activity-service';
import { writeAudit } from '@/server/services/audit-service';
import { getTimezone } from '@/server/services/user-context';

export interface RescheduleInput {
  date: string; // yyyy-MM-dd in user's timezone
  startTime: string; // HH:mm
  endTime?: string; // HH:mm
  reason?: string;
  confirm?: boolean;
}

/**
 * Moves an activity (or materialized recurring occurrence) to a new date/time in the user's
 * timezone, preserving tracked sessions and writing a RESCHEDULED audit entry.
 */
export async function rescheduleActivity(
  userId: string,
  id: string,
  input: RescheduleInput,
  now: Date = new Date(),
): Promise<ActivityDTO> {
  const tz = await getTimezone(userId);
  const target = await rowForWrite(userId, id);

  if (target.status === 'COMPLETED' || target.status === 'CANCELLED') {
    throw conflict(
      `Cannot reschedule a ${target.status.toLowerCase()} activity.`,
      'NOT_RESCHEDULABLE',
    );
  }

  const durationMs = Math.max(60_000, target.endAt.getTime() - target.startAt.getTime());
  const newStartAt = zonedDateTime(input.date, input.startTime, tz);
  const newEndAt = input.endTime
    ? zonedDateTime(input.date, input.endTime, tz)
    : new Date(newStartAt.getTime() + durationMs);

  if (newEndAt.getTime() <= newStartAt.getTime()) {
    throw new AppError(400, 'End time must be after start time', 'INVALID_RANGE');
  }

  // Idempotent for the exact same target window.
  if (
    target.startAt.getTime() === newStartAt.getTime() &&
    target.endAt.getTime() === newEndAt.getTime()
  ) {
    return toDTO(target, now);
  }

  if (newStartAt.getTime() < now.getTime() && !input.confirm) {
    throw new AppError(
      409,
      'Moving this activity into the past requires confirmation.',
      'CONFIRM_PAST',
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const open = await tx.activitySession.findFirst({
      where: { activityId: target.id, endedAt: null },
    });
    if (open) {
      await sessionRepository.close(tx, open, now);
    }

    const row = await tx.activity.update({
      where: { id: target.id },
      data: {
        startAt: newStartAt,
        endAt: newEndAt,
        status: 'PENDING',
        originalStartAt: target.originalStartAt ?? target.startAt,
        rescheduleCount: { increment: 1 },
      },
      include: activityInclude,
    });

    await writeAudit(tx, {
      userId,
      activityId: row.id,
      activityTitle: row.title,
      occurrenceDate: row.occurrenceDate,
      action: 'RESCHEDULED',
      before: { startAt: target.startAt.toISOString(), endAt: target.endAt.toISOString() },
      after: { startAt: row.startAt.toISOString(), endAt: row.endAt.toISOString() },
      reason: input.reason?.trim() || null,
    });

    return row;
  });

  const fresh = await activityRepository.findOwned(userId, updated.id);
  if (!fresh) throw new Error('Activity vanished');
  return toDTO(fresh, now);
}
