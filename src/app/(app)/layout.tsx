import { AppShell } from '@/components/layout/app-shell';
import { requireUser } from '@/lib/auth';
import * as categoryService from '@/server/services/category-service';
import { getGeneral } from '@/server/services/settings-service';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [settings, categories] = await Promise.all([getGeneral(user.id), categoryService.list(user.id)]);

  return (
    <AppShell
      user={{ id: user.id, email: user.email, name: user.name }}
      tz={settings.timezone}
      hour12={settings.timeFormat === '12h'}
      firstDayOfWeek={settings.firstDayOfWeek}
      defaultDurationMinutes={settings.defaultDurationMinutes}
      defaultReminderMinutes={settings.defaultReminderMinutes}
      categories={categories}
    >
      {children}
    </AppShell>
  );
}
