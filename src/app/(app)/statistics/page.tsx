import type { Metadata } from 'next';
import { StatisticsView } from '@/components/statistics/statistics-view';
import { requireUser } from '@/lib/auth';
import { addDaysStr, startOfWeekStr, toLocalDateStr } from '@/lib/time';
import { getGeneral } from '@/server/services/settings-service';
import { getStats } from '@/server/services/stats-service';

export const metadata: Metadata = { title: 'Statistics' };
export const dynamic = 'force-dynamic';

export default async function StatisticsPage() {
  const user = await requireUser();
  const settings = await getGeneral(user.id);
  const today = toLocalDateStr(new Date(), user.timezone);
  const weekStart = startOfWeekStr(today, settings.firstDayOfWeek);
  const [todayStats, weekStats] = await Promise.all([
    getStats(user.id, today, today),
    getStats(user.id, weekStart, addDaysStr(weekStart, 6)),
  ]);
  return <StatisticsView today={todayStats} week={weekStats} />;
}
