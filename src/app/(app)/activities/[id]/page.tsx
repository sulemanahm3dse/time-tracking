import { notFound } from 'next/navigation';
import { ActivityDetail } from '@/components/activities/activity-detail';
import { requireUser } from '@/lib/auth';
import { safeDecode } from '@/lib/api';
import { AppError } from '@/lib/errors';
import { getById } from '@/server/services/activity-service';

export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  try {
    const activity = await getById(user.id, safeDecode(id));
    return <ActivityDetail activity={activity} serverNow={new Date().toISOString()} />;
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  }
}
