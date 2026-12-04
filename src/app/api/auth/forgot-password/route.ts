import { publicRoute, readJson } from '@/lib/api';
import { forgotPasswordSchema } from '@/lib/validations/auth';
import { requestPasswordReset } from '@/server/services/auth-service';

export const POST = publicRoute(async (req) => {
  const input = forgotPasswordSchema.parse(await readJson(req));
  await requestPasswordReset(input, new URL(req.url).origin);
  return { ok: true };
});
