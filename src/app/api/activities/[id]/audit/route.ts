import { route, safeDecode } from '@/lib/api';
import { parseVirtualId } from '@/server/services/activity-service';
import { listAuditLogs } from '@/server/services/audit-service';

export const GET = route<{ id: string }>(async ({ userId, params }) => {
  const decoded = safeDecode(params.id);
  const virt = parseVirtualId(decoded);
  if (virt) {
    return listAuditLogs(userId, { activityId: virt.templateId });
  }
  return listAuditLogs(userId, { activityId: decoded });
});
