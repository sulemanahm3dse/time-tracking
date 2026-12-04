// Server-side helper that wraps route handlers: same-origin check, auth, error mapping.
import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError } from '@/lib/errors';
import { requireUserId } from '@/lib/auth';

export function errorResponse(e: unknown) {
  if (e instanceof ZodError) {
    return NextResponse.json(
      {
        error: 'Validation failed',
        code: 'VALIDATION',
        issues: e.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      { status: 400 },
    );
  }
  if (e instanceof AppError) {
    return NextResponse.json({ error: e.message, code: e.code, data: e.data }, { status: e.status });
  }
  console.error(e);
  return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
}

function sameOrigin(req: NextRequest) {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get('host');
  } catch {
    return false;
  }
}

export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new AppError(400, 'Invalid JSON body', 'BAD_JSON');
  }
}

export function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

type Ctx<P> = { req: NextRequest; userId: string; params: P };

/** Authenticated route. Every handler receives the verified `userId`. */
export function route<P extends Record<string, string> = Record<string, string>>(
  fn: (ctx: Ctx<P>) => Promise<unknown>,
) {
  return async (req: NextRequest, context: { params: Promise<P> }) => {
    try {
      if (!sameOrigin(req)) throw new AppError(403, 'Cross-origin request blocked', 'CSRF');
      const userId = await requireUserId();
      const params = await context.params;
      const result = await fn({ req, userId, params });
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

/** Unauthenticated route (login, register, cron dispatch). Still enforces same-origin for browsers. */
export function publicRoute(fn: (req: NextRequest) => Promise<unknown>) {
  return async (req: NextRequest) => {
    try {
      if (!sameOrigin(req)) throw new AppError(403, 'Cross-origin request blocked', 'CSRF');
      const result = await fn(req);
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (e) {
      return errorResponse(e);
    }
  };
}
