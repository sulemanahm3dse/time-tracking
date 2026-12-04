import { prisma } from '@/lib/prisma';
import type { GeneralSettings, NotificationPrefs } from '@/lib/validations/settings';
import type { GeneralSettingsDTO, NotificationPrefsDTO } from '@/types';

export async function getPrefs(userId: string): Promise<NotificationPrefsDTO & { defaultReminderMinutes: number | null }> {
  const p = await prisma.notificationPreference.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
  return {
    browserEnabled: p.browserEnabled,
    remindersEnabled: p.remindersEnabled,
    defaultReminderMinutes: p.defaultReminderMinutes,
    morningEnabled: p.morningEnabled,
    morningTime: p.morningTime,
    summaryEnabled: p.summaryEnabled,
    summaryTime: p.summaryTime,
    missedEnabled: p.missedEnabled,
  };
}

export async function updatePrefs(userId: string, input: NotificationPrefs) {
  await prisma.notificationPreference.upsert({
    where: { userId },
    update: input,
    create: { userId, ...input },
  });
  return getPrefs(userId);
}

export async function getGeneral(userId: string): Promise<GeneralSettingsDTO> {
  const [user, settings, prefs] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } }),
    prisma.userSettings.upsert({ where: { userId }, update: {}, create: { userId } }),
    prisma.notificationPreference.upsert({ where: { userId }, update: {}, create: { userId } }),
  ]);
  return {
    timezone: user.timezone,
    timeFormat: settings.timeFormat === '24h' ? '24h' : '12h',
    firstDayOfWeek: settings.firstDayOfWeek,
    defaultDurationMinutes: settings.defaultDurationMinutes,
    defaultReminderMinutes: prefs.defaultReminderMinutes,
  };
}

export async function updateGeneral(userId: string, input: GeneralSettings) {
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { timezone: input.timezone } }),
    prisma.userSettings.upsert({
      where: { userId },
      update: {
        timeFormat: input.timeFormat,
        firstDayOfWeek: input.firstDayOfWeek,
        defaultDurationMinutes: input.defaultDurationMinutes,
      },
      create: {
        userId,
        timeFormat: input.timeFormat,
        firstDayOfWeek: input.firstDayOfWeek,
        defaultDurationMinutes: input.defaultDurationMinutes,
      },
    }),
    prisma.notificationPreference.upsert({
      where: { userId },
      update: { defaultReminderMinutes: input.defaultReminderMinutes },
      create: { userId, defaultReminderMinutes: input.defaultReminderMinutes },
    }),
  ]);
  return getGeneral(userId);
}
