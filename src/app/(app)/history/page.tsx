import type { Metadata } from 'next';
import { HistoryView } from '@/components/history/history-view';
import { requireUser } from '@/lib/auth';
import { toLocalDateStr } from '@/lib/time';

export const metadata: Metadata = { title: 'History' };

export default async function HistoryPage() {
  const user = await requireUser();
  return <HistoryView today={toLocalDateStr(new Date(), user.timezone)} />;
}
