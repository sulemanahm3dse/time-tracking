import type { Metadata } from 'next';
import { ActivitiesView } from '@/components/activities/activities-view';
import { requireUser } from '@/lib/auth';
import { addDaysStr, toLocalDateStr } from '@/lib/time';
import { listForDays, listSeries } from '@/server/services/activity-service';

export const metadata: Metadata = { title: 'Activities' };

export default async function ActivitiesPage() {
  const user = await requireUser();
  const today = toLocalDateStr(new Date(), user.timezone);
  const [upcoming, series] = await Promise.all([
    listForDays(user.id, today, addDaysStr(today, 6)),
    listSeries(user.id),
  ]);
  return <ActivitiesView upcoming={upcoming} series={series} today={today} />;
}
