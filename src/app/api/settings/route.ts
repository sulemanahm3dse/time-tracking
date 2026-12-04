import { readJson, route } from '@/lib/api';
import { generalSettingsSchema } from '@/lib/validations/settings';
import { getGeneral, updateGeneral } from '@/server/services/settings-service';

export const GET = route(async ({ userId }) => ({ settings: await getGeneral(userId) }));

export const PUT = route(async ({ req, userId }) => {
  const input = generalSettingsSchema.parse(await readJson(req));
  return { settings: await updateGeneral(userId, input) };
});
