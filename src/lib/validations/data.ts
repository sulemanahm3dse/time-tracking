import { z } from 'zod';
import { FREQUENCIES } from '@/lib/recurrence';
import { PRIORITIES } from '@/lib/validations/activity';
import { AUDIT_ACTIONS } from '@/lib/validations/audit';
import { generalSettingsSchema, notificationPrefsSchema } from '@/lib/validations/settings';

const isoDate = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid date');

export const exportSchema = z.object({
  version: z.literal(1),
  exportedAt: isoDate.optional(),
  categories: z.array(
    z.object({
      id: z.string(),
      name: z.string().min(1).max(40),
      icon: z.string().max(64),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      description: z.string().nullish(),
    }),
  ),
  activities: z.array(
    z.object({
      id: z.string(),
      title: z.string().min(1).max(120),
      description: z.string().nullish(),
      notes: z.string().nullish(),
      categoryId: z.string().nullish(),
      startAt: isoDate,
      endAt: isoDate,
      estimatedMinutes: z.number().int().nullish(),
      priority: z.enum(PRIORITIES),
      reminderMinutes: z.number().int().nullish(),
      status: z.enum(['PENDING', 'COMPLETED', 'CANCELLED']),
      completedAt: isoDate.nullish(),
      parentId: z.string().nullish(),
      occurrenceDate: z.string().nullish(),
      recurrence: z
        .object({
          freq: z.enum(FREQUENCIES),
          interval: z.number().int().min(1).max(52),
          byWeekday: z.array(z.number().int().min(1).max(7)),
          until: z.string().nullable(),
        })
        .nullish(),
    }),
  ),
  sessions: z.array(
    z.object({
      id: z.string(),
      activityId: z.string(),
      startedAt: isoDate,
      endedAt: isoDate.nullable(),
    }),
  ),
  auditLogs: z
    .array(
      z.object({
        id: z.string(),
        activityId: z.string().nullable(),
        activityTitle: z.string().max(200),
        occurrenceDate: z.string().nullable(),
        action: z.enum(AUDIT_ACTIONS),
        before: z.string().nullable(),
        after: z.string().nullable(),
        reason: z.string().nullable(),
        source: z.enum(['USER', 'SYSTEM']),
        createdAt: isoDate,
      }),
    )
    .optional(),
  settings: z
    .object({
      general: generalSettingsSchema.optional(),
      notifications: notificationPrefsSchema.optional(),
    })
    .optional(),
});

export type ExportData = z.infer<typeof exportSchema>;
