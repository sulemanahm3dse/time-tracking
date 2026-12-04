import { route } from '@/lib/api';
import { listMissedActivities } from '@/server/services/missed-service';

export const GET = route(async ({ req, userId }) => {
  const { searchParams } = new URL(req.url);
  const now = new Date();
  const fromParam = searchParams.get('from');
  const toParam = searchParams.get('to');
  const from = fromParam ? new Date(fromParam) : new Date(now.getTime() - 7 * 86_400_000);
  const to = toParam ? new Date(toParam) : now;
  return listMissedActivities(userId, from, to, now);
});
