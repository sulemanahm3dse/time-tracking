import { prisma } from '@/lib/prisma';
import { sendPush, type PushPayload } from '@/lib/push';

const MAX_CONSECUTIVE_FAILURES = 10;

/** Idempotent: the same browser endpoint is never stored twice, and moves to the current user. */
export async function subscribe(
  userId: string,
  input: { endpoint: string; keys: { p256dh: string; auth: string }; userAgent?: string },
) {
  await prisma.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    update: {
      userId,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
      userAgent: input.userAgent,
      failureCount: 0,
    },
    create: {
      userId,
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
      userAgent: input.userAgent,
    },
  });
}

export async function unsubscribe(userId: string, endpoint: string) {
  await prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
}

export async function countSubscriptions(userId: string) {
  return prisma.pushSubscription.count({ where: { userId } });
}

export interface DeliveryReport {
  devices: number;
  delivered: number;
  failed: number;
  expired: number;
}

/** Sends to every device of a user. Dead subscriptions are removed; flaky ones are counted. */
export async function sendToUser(userId: string, payload: PushPayload): Promise<DeliveryReport> {
  const subs = await prisma.pushSubscription.findMany({ where: { userId } });
  const report: DeliveryReport = { devices: subs.length, delivered: 0, failed: 0, expired: 0 };
  await Promise.all(
    subs.map(async (sub) => {
      const result = await sendPush(sub, payload);
      if (result === 'sent') {
        report.delivered++;
        await prisma.pushSubscription.update({
          where: { id: sub.id },
          data: { lastSuccessAt: new Date(), failureCount: 0 },
        });
      } else if (result === 'expired') {
        report.expired++;
        await prisma.pushSubscription.deleteMany({ where: { id: sub.id } });
      } else {
        report.failed++;
        const failures = sub.failureCount + 1;
        if (failures >= MAX_CONSECUTIVE_FAILURES) {
          await prisma.pushSubscription.deleteMany({ where: { id: sub.id } });
        } else {
          await prisma.pushSubscription.update({
            where: { id: sub.id },
            data: { failureCount: failures },
          });
        }
      }
    }),
  );
  return report;
}
