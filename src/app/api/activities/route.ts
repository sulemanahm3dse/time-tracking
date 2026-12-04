import { AppError } from '@/lib/errors';
import { readJson, route } from '@/lib/api';
import { daysBetween } from '@/lib/time';
import { activityInputSchema, rangeQuerySchema } from '@/lib/validations/activity';
import { create, listForDays } from '@/server/services/activity-service';

const MAX_RANGE_DAYS = 366;

export const GET = route(async ({ req, userId }) => {
  const sp = req.nextUrl.searchParams;
  const { from, to } = rangeQuerySchema.parse({ from: sp.get('from'), to: sp.get('to') });
  if (to < from || daysBetween(from, to) > MAX_RANGE_DAYS) {
    throw new AppError(400, `Range must be between 0 and ${MAX_RANGE_DAYS} days`, 'BAD_RANGE');
  }
  return { activities: await listForDays(userId, from, to), serverNow: new Date().toISOString() };
});

export const POST = route(async ({ req, userId }) => {
  const input = activityInputSchema.parse(await readJson(req));
  return { activity: await create(userId, input) };
});
