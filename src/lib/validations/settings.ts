import { z } from 'zod';
import { isValidTimeZone } from '@/lib/time';
import { timeString } from '@/lib/validations/activity';

export const generalSettingsSchema = z.object({
  timezone: z.string().refine(isValidTimeZone, 'Unknown timezone'),
  timeFormat: z.enum(['12h', '24h']),
  firstDayOfWeek: z.number().int().min(0).max(6),
  defaultDurationMinutes: z.number().int().min(5).max(480),
  defaultReminderMinutes: z.number().int().min(0).max(10_080).nullable(),
});

export const notificationPrefsSchema = z.object({
  browserEnabled: z.boolean(),
  remindersEnabled: z.boolean(),
  morningEnabled: z.boolean(),
  morningTime: timeString,
  summaryEnabled: z.boolean(),
  summaryTime: timeString,
  missedEnabled: z.boolean(),
});

export const pushSubscribeSchema = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
  userAgent: z.string().max(300).optional(),
});

export const pushUnsubscribeSchema = z.object({ endpoint: z.string().min(1) });

export type GeneralSettings = z.infer<typeof generalSettingsSchema>;
export type NotificationPrefs = z.infer<typeof notificationPrefsSchema>;
