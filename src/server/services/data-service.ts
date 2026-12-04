import { AppError } from '@/lib/errors';
import { prisma } from '@/lib/prisma';
import { parseByWeekday, serializeByWeekday } from '@/lib/recurrence';
import { exportSchema, type ExportData } from '@/lib/validations/data';
import { ensureDefaultCategories } from '@/server/services/category-service';
import { getGeneral, getPrefs, updateGeneral, updatePrefs } from '@/server/services/settings-service';

export async function exportData(userId: string): Promise<ExportData> {
  const [categories, activities, sessions, auditLogs, general, prefs] = await Promise.all([
    prisma.category.findMany({ where: { userId } }),
    prisma.activity.findMany({ where: { userId }, include: { recurrence: true } }),
    prisma.activitySession.findMany({ where: { userId } }),
    prisma.auditLog.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    getGeneral(userId),
    getPrefs(userId),
  ]);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon,
      color: c.color,
      description: c.description,
    })),
    activities: activities.map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      notes: a.notes,
      categoryId: a.categoryId,
      startAt: a.startAt.toISOString(),
      endAt: a.endAt.toISOString(),
      estimatedMinutes: a.estimatedMinutes,
      priority: a.priority as 'LOW' | 'MEDIUM' | 'HIGH',
      reminderMinutes: a.reminderMinutes,
      status: a.status as 'PENDING' | 'COMPLETED' | 'CANCELLED',
      completedAt: a.completedAt?.toISOString() ?? null,
      parentId: a.parentId,
      occurrenceDate: a.occurrenceDate,
      recurrence: a.recurrence
        ? {
            freq: a.recurrence.freq as 'DAILY',
            interval: a.recurrence.interval,
            byWeekday: parseByWeekday(a.recurrence.byWeekday),
            until: a.recurrence.until,
          }
        : null,
    })),
    sessions: sessions.map((s) => ({
      id: s.id,
      activityId: s.activityId,
      startedAt: s.startedAt.toISOString(),
      endedAt: s.endedAt?.toISOString() ?? null,
    })),
    settings: {
      general,
      notifications: {
        browserEnabled: prefs.browserEnabled,
        remindersEnabled: prefs.remindersEnabled,
        morningEnabled: prefs.morningEnabled,
        morningTime: prefs.morningTime,
        summaryEnabled: prefs.summaryEnabled,
        summaryTime: prefs.summaryTime,
        missedEnabled: prefs.missedEnabled,
      },
    },
  };
}

/**
 * Adds the exported data to the account (ids are remapped, categories are matched by name).
 * Importing the same file twice duplicates activities; use "Delete all data" first to replace.
 */
export async function importData(userId: string, raw: unknown) {
  const parsed = exportSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError(400, 'This file is not a valid export', 'BAD_IMPORT', {
      issues: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`),
    });
  }
  const data = parsed.data;

  const counts = await prisma.$transaction(
    async (tx) => {
      const existing = await tx.category.findMany({ where: { userId } });
      const catMap = new Map<string, string>();
      for (const c of data.categories) {
        const found = existing.find((e) => e.name.toLowerCase() === c.name.toLowerCase());
        if (found) {
          catMap.set(c.id, found.id);
          continue;
        }
        const created = await tx.category.create({
          data: { userId, name: c.name, icon: c.icon, color: c.color, description: c.description ?? null },
        });
        existing.push(created);
        catMap.set(c.id, created.id);
      }

      // Templates / one-offs first so occurrence rows can point at their new parent id.
      const ordered = [...data.activities].sort((a, b) => Number(!!a.parentId) - Number(!!b.parentId));
      const idMap = new Map<string, string>();
      for (const a of ordered) {
        const parentId = a.parentId ? (idMap.get(a.parentId) ?? null) : null;
        const created = await tx.activity.create({
          data: {
            userId,
            categoryId: a.categoryId ? (catMap.get(a.categoryId) ?? null) : null,
            title: a.title,
            description: a.description ?? null,
            notes: a.notes ?? null,
            startAt: new Date(a.startAt),
            endAt: new Date(a.endAt),
            estimatedMinutes: a.estimatedMinutes ?? null,
            priority: a.priority,
            reminderMinutes: a.reminderMinutes ?? null,
            status: a.status,
            completedAt: a.completedAt ? new Date(a.completedAt) : null,
            parentId,
            occurrenceDate: parentId ? (a.occurrenceDate ?? null) : null,
            recurrence: a.recurrence
              ? {
                  create: {
                    freq: a.recurrence.freq,
                    interval: a.recurrence.interval,
                    byWeekday: serializeByWeekday(a.recurrence.byWeekday),
                    until: a.recurrence.until,
                  },
                }
              : undefined,
          },
        });
        idMap.set(a.id, created.id);
      }

      let sessions = 0;
      let openSeen = false;
      for (const s of data.sessions) {
        const activityId = idMap.get(s.activityId);
        if (!activityId) continue;
        // Never import a second running session: the app allows only one at a time.
        const endedAt = s.endedAt ?? (openSeen ? s.startedAt : null);
        if (!s.endedAt) openSeen = true;
        const start = new Date(s.startedAt);
        const end = endedAt ? new Date(endedAt) : null;
        await tx.activitySession.create({
          data: {
            userId,
            activityId,
            startedAt: start,
            endedAt: end,
            duration: end ? Math.max(0, Math.floor((end.getTime() - start.getTime()) / 1000)) : null,
          },
        });
        sessions++;
      }
      return { categories: catMap.size, activities: idMap.size, sessions };
    },
    { timeout: 60_000, maxWait: 10_000 },
  );

  if (data.settings?.general) await updateGeneral(userId, data.settings.general);
  if (data.settings?.notifications) await updatePrefs(userId, data.settings.notifications);
  return counts;
}

/** Deletes activities, sessions and categories (the account, settings and devices stay). */
export async function deleteAllData(userId: string) {
  await prisma.$transaction([
    prisma.auditLog.deleteMany({ where: { userId } }),
    prisma.notificationLog.deleteMany({ where: { userId } }),
    prisma.activitySession.deleteMany({ where: { userId } }),
    prisma.activity.deleteMany({ where: { userId } }),
    prisma.category.deleteMany({ where: { userId } }),
  ]);
  await ensureDefaultCategories(userId);
}
