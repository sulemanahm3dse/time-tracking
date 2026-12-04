import { z } from 'zod';

export const AUDIT_ACTIONS = [
  'CREATED',
  'UPDATED',
  'TIME_CHANGED',
  'MISSED',
  'RESCHEDULED',
  'STARTED',
  'PAUSED',
  'RESUMED',
  'STOPPED',
  'COMPLETED',
  'CANCELLED',
  'REOPENED',
  'DELETED',
] as const;

export const rescheduleSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Invalid start time'),
  endTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Invalid end time')
    .optional(),
  reason: z.string().trim().max(300).optional(),
  confirm: z.boolean().optional(),
});

export const auditQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  action: z.enum(AUDIT_ACTIONS).optional(),
});
