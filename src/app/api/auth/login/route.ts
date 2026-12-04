import { publicRoute, readJson } from '@/lib/api';
import { setSessionCookie } from '@/lib/auth';
import { loginSchema } from '@/lib/validations/auth';
import { login } from '@/server/services/auth-service';

export const POST = publicRoute(async (req) => {
  const input = loginSchema.parse(await readJson(req));
  const userId = await login(input);
  await setSessionCookie(userId);
  return { ok: true };
});
