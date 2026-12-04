// For an external cron (e.g. when you run with ENABLE_SCHEDULER="false"):
//   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://your-app/api/notifications/dispatch
import { timingSafeEqual } from 'node:crypto';
import { publicRoute } from '@/lib/api';
import { AppError } from '@/lib/errors';
import { dispatchAll } from '@/server/services/notification-service';

function authorized(header: string | null) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header?.startsWith('Bearer ')) return false;
  const a = Buffer.from(header.slice(7));
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const POST = publicRoute(async (req) => {
  if (!authorized(req.headers.get('authorization'))) throw new AppError(401, 'Unauthorized');
  return dispatchAll();
});
