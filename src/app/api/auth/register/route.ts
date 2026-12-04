import { publicRoute, readJson } from '@/lib/api';
import { setSessionCookie } from '@/lib/auth';
import { registerSchema } from '@/lib/validations/auth';
import { register } from '@/server/services/auth-service';

export const POST = publicRoute(async (req) => {
  const input = registerSchema.parse(await readJson(req));
  const userId = await register(input);
  await setSessionCookie(userId);
  return { ok: true };
});
