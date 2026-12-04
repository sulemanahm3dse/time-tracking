import type { Metadata } from 'next';
import { SettingsView } from '@/components/settings/settings-view';
import { requireUser } from '@/lib/auth';
import { getGeneral, getPrefs } from '@/server/services/settings-service';

export const metadata: Metadata = { title: 'Settings' };
export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const user = await requireUser();
  const [general, prefs] = await Promise.all([getGeneral(user.id), getPrefs(user.id)]);
  const { defaultReminderMinutes: _ignored, ...notificationPrefs } = prefs;
  void _ignored;
  return <SettingsView general={general} prefs={notificationPrefs} />;
}
