import { z } from 'zod';
import { FREQUENCIES } from '@/lib/recurrence';

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'] as const;
export const REMINDER_OPTIONS = [0, 5, 10, 15, 30, 60, 120, 1440] as const;

export const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
export const timeString = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm');

export const repeatSchema = z
  .object({
    freq: z.enum(FREQUENCIES),
    interval: z.number().int().min(1).max(52),
    byWeekday: z.array(z.number().int().min(1).max(7)),
    until: dateString.nullable(),
  })
  .refine((r) => !['SPECIFIC_DAYS', 'CUSTOM'].includes(r.freq) || r.byWeekday.length > 0, {
    message: 'Pick at least one weekday',
    path: ['byWeekday'],
  });

export const activityInputSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(120),
    description: z.string().max(1000).optional(),
    notes: z.string().max(4000).optional(),
    categoryId: z.string().nullish(),
    date: dateString,
    startTime: timeString,
    endTime: timeString,
    estimatedMinutes: z.number().int().min(1).max(1440).nullish(),
    priority: z.enum(PRIORITIES),
    /** Minutes before start; null/undefined = no reminder. */
    reminderMinutes: z.number().int().min(0).max(10_080).nullish(),
    /** undefined = leave unchanged (updates); null = not recurring. */
    repeat: repeatSchema.nullish(),
  })
  .refine((v) => v.endTime > v.startTime, {
    message: 'End time must be after start time',
    path: ['endTime'],
  });

export type ActivityInput = z.infer<typeof activityInputSchema>;

export const TIMER_ACTIONS = [
  'start',
  'resume',
  'pause',
  'stop',
  'complete',
  'cancel',
  'reopen',
] as const;
export type TimerAction = (typeof TIMER_ACTIONS)[number];

export const timerActionSchema = z.object({
  activityId: z.string().min(1),
  action: z.enum(TIMER_ACTIONS),
  stopOthers: z.boolean().optional(),
  /** Device timestamp for replayed offline actions. Clamped to the server's "now". */
  at: z.iso.datetime().optional(),
});

export const scopeSchema = z.enum(['occurrence', 'series']).default('occurrence');

export const rangeQuerySchema = z.object({ from: dateString, to: dateString });
