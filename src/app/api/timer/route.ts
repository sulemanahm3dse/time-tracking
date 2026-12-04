import { readJson, route } from '@/lib/api';
import { timerActionSchema } from '@/lib/validations/activity';
import { getActive } from '@/server/services/activity-service';
import { perform } from '@/server/services/timer-service';

/** Server clock + the running activity: lets clients correct for device clock skew after sleep. */
export const GET = route(async ({ userId }) => ({
  serverNow: new Date().toISOString(),
  active: await getActive(userId),
}));

export const POST = route(async ({ req, userId }) => {
  const input = timerActionSchema.parse(await readJson(req));
  const activity = await perform(userId, input.activityId, input.action, {
    at: input.at ? new Date(input.at) : undefined,
    stopOthers: input.stopOthers,
  });
  return { activity, serverNow: new Date().toISOString() };
});
