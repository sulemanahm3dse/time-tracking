import { readJson, route } from '@/lib/api';
import { importData } from '@/server/services/data-service';

export const POST = route(async ({ req, userId }) => ({
  imported: await importData(userId, await readJson(req)),
}));
