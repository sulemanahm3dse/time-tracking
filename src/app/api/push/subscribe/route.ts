import { readJson, route } from '@/lib/api';
import { pushSubscribeSchema, pushUnsubscribeSchema } from '@/lib/validations/settings';
import { countSubscriptions, subscribe, unsubscribe } from '@/server/services/push-service';

export const GET = route(async ({ userId }) => ({ devices: await countSubscriptions(userId) }));

export const POST = route(async ({ req, userId }) => {
  await subscribe(userId, pushSubscribeSchema.parse(await readJson(req)));
  return { ok: true, devices: await countSubscriptions(userId) };
});

export const DELETE = route(async ({ req, userId }) => {
  const { endpoint } = pushUnsubscribeSchema.parse(await readJson(req));
  await unsubscribe(userId, endpoint);
  return { ok: true, devices: await countSubscriptions(userId) };
});
