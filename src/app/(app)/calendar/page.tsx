import type { Metadata } from 'next';
import { CalendarView } from '@/components/calendar/calendar-view';
import { requireUser } from '@/lib/auth';
import { toLocalDateStr } from '@/lib/time';

export const metadata: Metadata = { title: 'Calendar' };

export default async function CalendarPage() {
  const user = await requireUser();
  return <CalendarView initialDate={toLocalDateStr(new Date(), user.timezone)} />;
}
