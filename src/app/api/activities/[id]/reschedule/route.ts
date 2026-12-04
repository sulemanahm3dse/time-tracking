import { readJson, route, safeDecode } from '@/lib/api';
import { rescheduleSchema } from '@/lib/validations/audit';
import { rescheduleActivity } from '@/server/services/reschedule-service';

export const POST = route<{ id: string }>(async ({ req, userId, params }) => {
  const input = rescheduleSchema.parse(await readJson(req));
  return rescheduleActivity(userId, safeDecode(params.id), input);
});
