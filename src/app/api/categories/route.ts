import { readJson, route } from '@/lib/api';
import { categoryInputSchema } from '@/lib/validations/category';
import * as categories from '@/server/services/category-service';

export const GET = route(async ({ userId }) => ({ categories: await categories.list(userId) }));

export const POST = route(async ({ req, userId }) => {
  const input = categoryInputSchema.parse(await readJson(req));
  return { category: await categories.create(userId, input) };
});
