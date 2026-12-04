import { route } from '@/lib/api';
import { auditQuerySchema } from '@/lib/validations/audit';
import { listAuditLogs } from '@/server/services/audit-service';

export const GET = route(async ({ req, userId }) => {
  const { searchParams } = new URL(req.url);
  const parsed = auditQuerySchema.parse({
    from: searchParams.get('from') || undefined,
    to: searchParams.get('to') || undefined,
    action: searchParams.get('action') || undefined,
  });
  return listAuditLogs(userId, {
    from: parsed.from ? new Date(parsed.from) : undefined,
    to: parsed.to ? new Date(parsed.to) : undefined,
    action: parsed.action,
  });
});
