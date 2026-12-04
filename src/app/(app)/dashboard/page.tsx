import type { Metadata } from 'next';
import { DashboardView } from '@/components/dashboard/dashboard-view';
import { requireUser } from '@/lib/auth';
import { toLocalDateStr } from '@/lib/time';
import { getActive, listForDays } from '@/server/services/activity-service';
import { listMissedActivities, recordMissedForUser } from '@/server/services/missed-service';

export const metadata: Metadata = { title: 'Today' };

export default async function DashboardPage() {
  const user = await requireUser();
  const now = new Date();
  const today = toLocalDateStr(now, user.timezone);
  await recordMissedForUser(user.id, now);
  const from = new Date(now.getTime() - 7 * 86_400_000);
  const [activities, active, missed] = await Promise.all([
    listForDays(user.id, today, today),
    getActive(user.id),
    listMissedActivities(user.id, from, now, now),
  ]);

  return (
    <DashboardView
      activities={activities}
      missed={missed}
      active={active}
      serverNow={now.toISOString()}
      name={user.name}
    />
  );
}
