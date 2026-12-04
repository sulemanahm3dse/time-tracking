import { prisma } from '@/lib/prisma';
import type { ActivityDTO } from '@/types';
import { listForRange, rowForWrite } from '@/server/services/activity-service';
import { writeAudit } from '@/server/services/audit-service';

/**
 * Records a single MISSED audit entry per (activityId, occurrenceDate, startAt) for any
 * activity whose endAt has passed and is not COMPLETED/CANCELLED/ACTIVE.
 */
export async function recordMissedForUser(
  userId: string,
  now: Date = new Date(),
  lookbackDays = 7,
): Promise<number> {
  const from = new Date(now.getTime() - lookbackDays * 86_400_000);
  const activities = await listForRange(userId, from, now, now);
  const missed = activities.filter((a) => a.status === 'MISSED');
  let recorded = 0;

  for (const a of missed) {
    const real = await rowForWrite(userId, a.id);
    const existing = await prisma.auditLog.findMany({
      where: {
        userId,
        action: 'MISSED',
        activityId: real.id,
        occurrenceDate: real.occurrenceDate,
      },
      select: { after: true },
    });
    const startIso = real.startAt.toISOString();
    const alreadyLogged = existing.some((row) => {
      if (!row.after) return false;
      try {
        return (JSON.parse(row.after) as { startAt?: string }).startAt === startIso;
      } catch {
        return false;
      }
    });
    if (alreadyLogged) continue;

    await writeAudit(prisma, {
      userId,
      activityId: real.id,
      activityTitle: real.title,
      occurrenceDate: real.occurrenceDate,
      action: 'MISSED',
      after: { startAt: startIso, endAt: real.endAt.toISOString() },
      source: 'SYSTEM',
    });
    recorded++;
  }

  return recorded;
}

/** Lists missed activities in [from, to). */
export async function listMissedActivities(
  userId: string,
  from: Date,
  to: Date,
  now: Date = new Date(),
): Promise<ActivityDTO[]> {
  const activities = await listForRange(userId, from, to, now);
  return activities.filter((a) => a.status === 'MISSED');
}
