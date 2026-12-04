import { AppError } from '@/lib/errors';
import { route } from '@/lib/api';
import { daysBetween } from '@/lib/time';
import { rangeQuerySchema } from '@/lib/validations/activity';
import { getStats } from '@/server/services/stats-service';

export const GET = route(async ({ req, userId }) => {
  const sp = req.nextUrl.searchParams;
  const { from, to } = rangeQuerySchema.parse({ from: sp.get('from'), to: sp.get('to') });
  if (to < from || daysBetween(from, to) > 366) throw new AppError(400, 'Bad range', 'BAD_RANGE');
  return { stats: await getStats(userId, from, to) };
});
