import type { Prisma } from '@prisma/client';
import { AppError, notFound } from '@/lib/errors';
import { prisma } from '@/lib/prisma';
import { occursOn, parseByWeekday, serializeByWeekday, type RuleLike } from '@/lib/recurrence';
import { totalSeconds } from '@/lib/timer';
import {
  eachDay,
  localDayBounds,
  toLocalDateStr,
  toLocalTimeStr,
  zonedDateTime,
} from '@/lib/time';
import type { ActivityInput } from '@/lib/validations/activity';
import type { ActivityDTO, DisplayStatus, Priority, RecurrenceDTO } from '@/types';
import {
  activityInclude,
  activityRepository,
  type ActivityRow,
} from '@/server/repositories/activity-repository';
import { getTimezone } from '@/server/services/user-context';
import { writeAudit } from '@/server/services/audit-service';

const VIRTUAL_PREFIX = 'v:';
export const virtualId = (templateId: string, day: string) => `${VIRTUAL_PREFIX}${templateId}:${day}`;
export function parseVirtualId(id: string): { templateId: string; day: string } | null {
  if (!id.startsWith(VIRTUAL_PREFIX)) return null;
  const [, templateId, day] = id.split(':');
  return templateId && day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? { templateId, day } : null;
}

type RuleRow = { freq: string; interval: number; byWeekday: string; until: string | null };

function ruleFromRow(r: RuleRow): RuleLike {
  return {
    freq: r.freq as RuleLike['freq'],
    interval: r.interval,
    byWeekday: parseByWeekday(r.byWeekday),
    until: r.until,
  };
}

const ruleDTO = (r: RuleRow): RecurrenceDTO => ruleFromRow(r);

export function deriveStatus(row: ActivityRow, now: Date): DisplayStatus {
  if (row.status === 'CANCELLED') return 'CANCELLED';
  if (row.status === 'COMPLETED') return 'COMPLETED';
  if (row.sessions.some((s) => !s.endedAt)) return 'ACTIVE';
  if (row.endAt.getTime() < now.getTime()) return 'MISSED';
  if (row.sessions.length > 0) return 'PAUSED';
  return 'PENDING';
}

export function toDTO(row: ActivityRow, now: Date = new Date(), isVirtual = false): ActivityDTO {
  const open = row.sessions.find((s) => !s.endedAt) ?? null;
  const rule = row.recurrence ?? row.parent?.recurrence ?? null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    notes: row.notes,
    category: row.category
      ? {
          id: row.category.id,
          name: row.category.name,
          icon: row.category.icon,
          color: row.category.color,
          description: row.category.description,
        }
      : null,
    startAt: row.startAt.toISOString(),
    endAt: row.endAt.toISOString(),
    estimatedMinutes: row.estimatedMinutes,
    priority: row.priority as Priority,
    reminderMinutes: row.reminderMinutes,
    status: deriveStatus(row, now),
    storedStatus: row.status as ActivityDTO['storedStatus'],
    completedAt: row.completedAt?.toISOString() ?? null,
    sessions: row.sessions.map((s) => ({
      id: s.id,
      startedAt: s.startedAt.toISOString(),
      endedAt: s.endedAt?.toISOString() ?? null,
    })),
    trackedSeconds: totalSeconds(row.sessions, now.getTime()),
    openSessionStartedAt: open?.startedAt.toISOString() ?? null,
    isVirtual,
    isTemplate: !!row.recurrence,
    seriesId: row.parentId ?? (row.recurrence ? row.id : null),
    occurrenceDate: row.occurrenceDate,
    recurrence: rule ? ruleDTO(rule) : null,
    originalStartAt: row.originalStartAt?.toISOString() ?? null,
    rescheduleCount: row.rescheduleCount ?? 0,
  };
}

/** An occurrence that exists only as "template + date" (no DB row yet). */
function buildVirtual(t: ActivityRow, day: string, tz: string): ActivityRow {
  const startAt = zonedDateTime(day, toLocalTimeStr(t.startAt, tz), tz);
  const endAt = new Date(startAt.getTime() + (t.endAt.getTime() - t.startAt.getTime()));
  return {
    ...t,
    id: virtualId(t.id, day),
    startAt,
    endAt,
    status: 'PENDING',
    completedAt: null,
    parentId: t.id,
    occurrenceDate: day,
    originalStartAt: null,
    rescheduleCount: 0,
    recurrence: null,
    sessions: [],
    parent: t as ActivityRow['parent'],
  } as ActivityRow;
}

// ---------------------------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------------------------

/** Concrete activities plus generated occurrences of recurring templates in [start, end). */
export async function listForRange(
  userId: string,
  start: Date,
  end: Date,
  now: Date = new Date(),
): Promise<ActivityDTO[]> {
  const tz = await getTimezone(userId);
  const [concrete, templates] = await Promise.all([
    activityRepository.findConcrete(userId, start, end),
    activityRepository.findTemplates(userId),
  ]);
  const days = eachDay(toLocalDateStr(start, tz), toLocalDateStr(new Date(end.getTime() - 1), tz));
  const taken = new Set<string>();
  if (templates.length) {
    const rows = await activityRepository.findMaterializedKeys(
      userId,
      templates.map((t) => t.id),
      days,
    );
    for (const r of rows) taken.add(`${r.parentId}|${r.occurrenceDate}`);
  }

  const virtuals: ActivityRow[] = [];
  for (const t of templates) {
    if (!t.recurrence) continue;
    const rule = ruleFromRow(t.recurrence);
    const startDay = toLocalDateStr(t.startAt, tz);
    for (const day of days) {
      if (taken.has(`${t.id}|${day}`) || !occursOn(rule, startDay, day)) continue;
      const v = buildVirtual(t, day, tz);
      if (v.startAt >= start && v.startAt < end) virtuals.push(v);
    }
  }

  return [
    ...concrete.map((r) => toDTO(r, now)),
    ...virtuals.map((v) => toDTO(v, now, true)),
  ].sort((a, b) => a.startAt.localeCompare(b.startAt) || a.title.localeCompare(b.title));
}

/** Inclusive range of local calendar days. */
export async function listForDays(userId: string, fromDay: string, toDay: string) {
  const tz = await getTimezone(userId);
  return listForRange(userId, localDayBounds(fromDay, tz).start, localDayBounds(toDay, tz).end);
}

export async function listSeries(userId: string): Promise<ActivityDTO[]> {
  const now = new Date();
  return (await activityRepository.findTemplates(userId)).map((t) => toDTO(t, now));
}

export async function getById(userId: string, id: string): Promise<ActivityDTO> {
  const v = parseVirtualId(id);
  if (v) {
    const tz = await getTimezone(userId);
    const existing = await activityRepository.findOccurrence(userId, v.templateId, v.day);
    if (existing) return toDTO(existing);
    const t = await activityRepository.findOwned(userId, v.templateId);
    if (!t?.recurrence) throw notFound('Activity');
    if (!occursOn(ruleFromRow(t.recurrence), toLocalDateStr(t.startAt, tz), v.day)) {
      throw notFound('Activity');
    }
    return toDTO(buildVirtual(t, v.day, tz), new Date(), true);
  }
  const row = await activityRepository.findOwned(userId, id);
  if (!row) throw notFound('Activity');
  return toDTO(row);
}

/** The activity whose session is currently running (if any). */
export async function getActive(userId: string): Promise<ActivityDTO | null> {
  const session = await prisma.activitySession.findFirst({
    where: { userId, endedAt: null },
    select: { activityId: true },
  });
  if (!session) return null;
  const row = await activityRepository.findOwned(userId, session.activityId);
  return row ? toDTO(row) : null;
}

// ---------------------------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------------------------

/** Turns "template + day" into a real row (idempotent; safe under concurrent calls). */
export async function materializeOccurrence(
  userId: string,
  templateId: string,
  day: string,
): Promise<ActivityRow> {
  const existing = await activityRepository.findOccurrence(userId, templateId, day);
  if (existing) return existing;
  const tz = await getTimezone(userId);
  const t = await activityRepository.findOwned(userId, templateId);
  if (!t?.recurrence) throw notFound('Activity');
  if (!occursOn(ruleFromRow(t.recurrence), toLocalDateStr(t.startAt, tz), day)) {
    throw notFound('Activity');
  }
  const v = buildVirtual(t, day, tz);
  try {
    return await prisma.activity.create({
      data: {
        userId,
        categoryId: t.categoryId,
        title: t.title,
        description: t.description,
        notes: t.notes,
        startAt: v.startAt,
        endAt: v.endAt,
        estimatedMinutes: t.estimatedMinutes,
        priority: t.priority,
        reminderMinutes: t.reminderMinutes,
        parentId: t.id,
        occurrenceDate: day,
      },
      include: activityInclude,
    });
  } catch (e) {
    if ((e as { code?: string }).code === 'P2002') {
      const raced = await activityRepository.findOccurrence(userId, templateId, day);
      if (raced) return raced;
    }
    throw e;
  }
}

/** Resolves an id (real or virtual) to a real, owned row, creating the occurrence if needed. */
export async function rowForWrite(userId: string, id: string): Promise<ActivityRow> {
  const v = parseVirtualId(id);
  if (v) return materializeOccurrence(userId, v.templateId, v.day);
  const row = await activityRepository.findOwned(userId, id);
  if (!row) throw notFound('Activity');
  return row;
}

async function assertCategory(userId: string, categoryId: string | null | undefined) {
  if (categoryId && !(await activityRepository.categoryBelongsToUser(userId, categoryId))) {
    throw new AppError(400, 'Unknown category', 'BAD_CATEGORY');
  }
}

function ruleData(repeat: NonNullable<ActivityInput['repeat']>) {
  return {
    freq: repeat.freq,
    interval: repeat.interval,
    byWeekday: serializeByWeekday(repeat.byWeekday),
    until: repeat.until,
  };
}

function fields(input: ActivityInput, tz: string, dateStr: string) {
  return {
    title: input.title.trim(),
    description: input.description?.trim() || null,
    notes: input.notes?.trim() || null,
    categoryId: input.categoryId ?? null,
    startAt: zonedDateTime(dateStr, input.startTime, tz),
    endAt: zonedDateTime(dateStr, input.endTime, tz),
    estimatedMinutes: input.estimatedMinutes ?? null,
    priority: input.priority,
    reminderMinutes: input.reminderMinutes ?? null,
  };
}

export async function create(userId: string, input: ActivityInput): Promise<ActivityDTO> {
  const tz = await getTimezone(userId);
  await assertCategory(userId, input.categoryId);
  const row = await prisma.$transaction(async (tx) => {
    const created = await tx.activity.create({
      data: {
        userId,
        ...fields(input, tz, input.date),
        recurrence: input.repeat ? { create: ruleData(input.repeat) } : undefined,
      },
      include: activityInclude,
    });
    await writeAudit(tx, {
      userId,
      activityId: created.id,
      activityTitle: created.title,
      occurrenceDate: created.occurrenceDate,
      action: 'CREATED',
      after: { startAt: created.startAt.toISOString(), endAt: created.endAt.toISOString() },
    });
    return created;
  });
  return toDTO(row);
}

export type EditScope = 'occurrence' | 'series';

export async function update(
  userId: string,
  id: string,
  input: ActivityInput,
  scope: EditScope = 'occurrence',
): Promise<ActivityDTO> {
  const tz = await getTimezone(userId);
  await assertCategory(userId, input.categoryId);
  let target = await rowForWrite(userId, id);
  if (scope === 'series' && target.parentId) {
    const template = await activityRepository.findOwned(userId, target.parentId);
    if (template) target = template;
  }
  const isTemplate = !!target.recurrence;
  // A series keeps its own start date; editing it changes time-of-day, not the first occurrence.
  const dateStr = isTemplate ? toLocalDateStr(target.startAt, tz) : input.date;

  const newStartAt = zonedDateTime(dateStr, input.startTime, tz);
  const newEndAt = zonedDateTime(dateStr, input.endTime, tz);
  const timeChanged =
    target.startAt.getTime() !== newStartAt.getTime() || target.endAt.getTime() !== newEndAt.getTime();

  const data: Prisma.ActivityUpdateInput = {
    title: input.title.trim(),
    description: input.description?.trim() || null,
    notes: input.notes?.trim() || null,
    category: input.categoryId
      ? { connect: { id: input.categoryId } }
      : { disconnect: true },
    startAt: newStartAt,
    endAt: newEndAt,
    estimatedMinutes: input.estimatedMinutes ?? null,
    priority: input.priority,
    reminderMinutes: input.reminderMinutes ?? null,
  };

  if (isTemplate) {
    if (input.repeat) {
      const d = ruleData(input.repeat);
      data.recurrence = { upsert: { create: d, update: d } };
    } else if (input.repeat === null) {
      data.recurrence = { delete: true };
    }
  } else if (!target.parentId && input.repeat) {
    data.recurrence = { create: ruleData(input.repeat) };
  }

  const row = await prisma.$transaction(async (tx) => {
    const updated = await tx.activity.update({
      where: { id: target.id },
      data,
      include: activityInclude,
    });
    await writeAudit(tx, {
      userId,
      activityId: updated.id,
      activityTitle: updated.title,
      occurrenceDate: updated.occurrenceDate,
      action: timeChanged ? 'TIME_CHANGED' : 'UPDATED',
      before: timeChanged
        ? { startAt: target.startAt.toISOString(), endAt: target.endAt.toISOString() }
        : { title: target.title, priority: target.priority },
      after: timeChanged
        ? { startAt: updated.startAt.toISOString(), endAt: updated.endAt.toISOString() }
        : { title: updated.title, priority: updated.priority },
    });
    return updated;
  });
  return toDTO(row);
}

/**
 * Deleting a one-off removes it. Deleting an occurrence of a series cancels just that day (a
 * cancelled child row also stops the occurrence from being generated again). Scope "series"
 * deletes the template (history rows are kept and detached).
 */
export async function remove(
  userId: string,
  id: string,
  scope: EditScope = 'occurrence',
): Promise<void> {
  let target = await rowForWrite(userId, id);
  if (scope === 'series' && target.parentId) {
    const template = await activityRepository.findOwned(userId, target.parentId);
    if (template) target = template;
  }
  if (target.recurrence || (!target.parentId && scope === 'series')) {
    await prisma.$transaction(async (tx) => {
      await writeAudit(tx, {
        userId,
        activityId: target.id,
        activityTitle: target.title,
        occurrenceDate: target.occurrenceDate,
        action: 'DELETED',
      });
      await tx.activity.delete({ where: { id: target.id } });
    });
    return;
  }
  if (target.parentId) {
    await prisma.$transaction(async (tx) => {
      await tx.activitySession.updateMany({
        where: { activityId: target.id, endedAt: null },
        data: { endedAt: new Date() },
      });
      await tx.activity.update({ where: { id: target.id }, data: { status: 'CANCELLED' } });
      await writeAudit(tx, {
        userId,
        activityId: target.id,
        activityTitle: target.title,
        occurrenceDate: target.occurrenceDate,
        action: 'CANCELLED',
      });
    });
    return;
  }
  await prisma.$transaction(async (tx) => {
    await writeAudit(tx, {
      userId,
      activityId: target.id,
      activityTitle: target.title,
      occurrenceDate: target.occurrenceDate,
      action: 'DELETED',
    });
    await tx.activity.delete({ where: { id: target.id } });
  });
}
