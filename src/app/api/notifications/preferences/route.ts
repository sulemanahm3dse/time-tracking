import { readJson, route } from '@/lib/api';
import { notificationPrefsSchema } from '@/lib/validations/settings';
import { getPrefs, updatePrefs } from '@/server/services/settings-service';

export const GET = route(async ({ userId }) => ({ preferences: await getPrefs(userId) }));

export const PUT = route(async ({ req, userId }) => {
  const input = notificationPrefsSchema.parse(await readJson(req));
  return { preferences: await updatePrefs(userId, input) };
});
