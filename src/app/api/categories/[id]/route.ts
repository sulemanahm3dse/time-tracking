import { readJson, route } from '@/lib/api';
import { categoryInputSchema } from '@/lib/validations/category';
import * as categories from '@/server/services/category-service';

type P = { id: string };

export const PATCH = route<P>(async ({ req, userId, params }) => {
  const input = categoryInputSchema.parse(await readJson(req));
  return { category: await categories.update(userId, params.id, input) };
});

export const DELETE = route<P>(async ({ userId, params }) => {
  await categories.remove(userId, params.id);
  return { ok: true };
});
