import { publicRoute, readJson } from '@/lib/api';
import { resetPasswordSchema } from '@/lib/validations/auth';
import { resetPassword } from '@/server/services/auth-service';

export const POST = publicRoute(async (req) => {
  const input = resetPasswordSchema.parse(await readJson(req));
  await resetPassword(input);
  return { ok: true };
});
