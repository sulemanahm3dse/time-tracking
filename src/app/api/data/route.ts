import { route } from '@/lib/api';
import { deleteAllData } from '@/server/services/data-service';

export const DELETE = route(async ({ userId }) => {
  await deleteAllData(userId);
  return { ok: true };
});
