import { readJson, route, safeDecode } from '@/lib/api';
import { activityInputSchema, scopeSchema } from '@/lib/validations/activity';
import { getById, remove, update } from '@/server/services/activity-service';

type P = { id: string };

export const GET = route<P>(async ({ userId, params }) => ({
  activity: await getById(userId, safeDecode(params.id)),
}));

export const PATCH = route<P>(async ({ req, userId, params }) => {
  const input = activityInputSchema.parse(await readJson(req));
  const scope = scopeSchema.parse(req.nextUrl.searchParams.get('scope') ?? undefined);
  return { activity: await update(userId, safeDecode(params.id), input, scope) };
});

export const DELETE = route<P>(async ({ req, userId, params }) => {
  const scope = scopeSchema.parse(req.nextUrl.searchParams.get('scope') ?? undefined);
  await remove(userId, safeDecode(params.id), scope);
  return { ok: true };
});
