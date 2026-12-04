import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const activityInclude = {
  category: true,
  sessions: { orderBy: { startedAt: 'asc' } },
  recurrence: true,
  parent: { include: { recurrence: true } },
} satisfies Prisma.ActivityInclude;

export type ActivityRow = Prisma.ActivityGetPayload<{ include: typeof activityInclude }>;

// Every query takes `userId` and filters on it: there is no way to read another user's rows.
export const activityRepository = {
  findOwned: (userId: string, id: string) =>
    prisma.activity.findFirst({ where: { id, userId }, include: activityInclude }),

  findConcrete: (userId: string, start: Date, end: Date) =>
    prisma.activity.findMany({
      where: { userId, recurrence: { is: null }, startAt: { gte: start, lt: end } },
      include: activityInclude,
      orderBy: { startAt: 'asc' },
    }),

  findTemplates: (userId: string) =>
    prisma.activity.findMany({
      where: { userId, recurrence: { isNot: null } },
      include: activityInclude,
      orderBy: { startAt: 'asc' },
    }),

  findMaterializedKeys: (userId: string, parentIds: string[], days: string[]) =>
    prisma.activity.findMany({
      where: { userId, parentId: { in: parentIds }, occurrenceDate: { in: days } },
      select: { parentId: true, occurrenceDate: true },
    }),

  findOccurrence: (userId: string, parentId: string, occurrenceDate: string) =>
    prisma.activity.findFirst({
      where: { userId, parentId, occurrenceDate },
      include: activityInclude,
    }),

  categoryBelongsToUser: async (userId: string, categoryId: string) =>
    (await prisma.category.count({ where: { id: categoryId, userId } })) > 0,
};
