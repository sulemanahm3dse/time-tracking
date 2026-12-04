import type { Prisma } from '@prisma/client';

type Db = Prisma.TransactionClient;

export const sessionRepository = {
  /** The user's single running session, if any (with its activity's id/title). */
  findOpen: (db: Db, userId: string) =>
    db.activitySession.findFirst({
      where: { userId, endedAt: null },
      include: { activity: { select: { id: true, title: true } } },
    }),

  open: (db: Db, userId: string, activityId: string, startedAt: Date) =>
    db.activitySession.create({ data: { userId, activityId, startedAt } }),

  /** Closes a session. endedAt is never earlier than startedAt (clock skew / replay safety). */
  close: (db: Db, session: { id: string; startedAt: Date }, at: Date) => {
    const endedAt = at.getTime() < session.startedAt.getTime() ? session.startedAt : at;
    const duration = Math.max(0, Math.floor((endedAt.getTime() - session.startedAt.getTime()) / 1000));
    return db.activitySession.update({ where: { id: session.id }, data: { endedAt, duration } });
  },
};
