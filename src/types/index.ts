import type { Frequency } from '@/lib/recurrence';

export type StoredStatus = 'PENDING' | 'COMPLETED' | 'CANCELLED';
/** What the UI shows. ACTIVE / PAUSED / MISSED are derived from sessions + the clock. */
export type DisplayStatus = 'PENDING' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'MISSED' | 'CANCELLED';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface CategoryDTO {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string | null;
}

export interface SessionDTO {
  id: string;
  startedAt: string;
  endedAt: string | null;
}

export interface RecurrenceDTO {
  freq: Frequency;
  interval: number;
  byWeekday: number[];
  until: string | null;
}

export interface ActivityDTO {
  id: string; // "v:<templateId>:<yyyy-MM-dd>" for not-yet-materialized occurrences
  title: string;
  description: string | null;
  notes: string | null;
  category: CategoryDTO | null;
  startAt: string;
  endAt: string;
  estimatedMinutes: number | null;
  priority: Priority;
  reminderMinutes: number | null;
  status: DisplayStatus;
  storedStatus: StoredStatus;
  completedAt: string | null;
  sessions: SessionDTO[];
  trackedSeconds: number;
  openSessionStartedAt: string | null;
  isVirtual: boolean;
  isTemplate: boolean;
  seriesId: string | null;
  occurrenceDate: string | null;
  recurrence: RecurrenceDTO | null;
  originalStartAt: string | null;
  rescheduleCount: number;
}

export type AuditAction =
  | 'CREATED'
  | 'UPDATED'
  | 'TIME_CHANGED'
  | 'MISSED'
  | 'RESCHEDULED'
  | 'STARTED'
  | 'PAUSED'
  | 'RESUMED'
  | 'STOPPED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REOPENED'
  | 'DELETED';

export type AuditSource = 'USER' | 'SYSTEM';

export interface AuditLogDTO {
  id: string;
  userId: string;
  activityId: string | null;
  activityTitle: string;
  occurrenceDate: string | null;
  action: AuditAction;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string | null;
  source: AuditSource;
  createdAt: string;
}

export interface GeneralSettingsDTO {
  timezone: string;
  timeFormat: '12h' | '24h';
  firstDayOfWeek: number;
  defaultDurationMinutes: number;
  defaultReminderMinutes: number | null;
}

export interface NotificationPrefsDTO {
  browserEnabled: boolean;
  remindersEnabled: boolean;
  morningEnabled: boolean;
  morningTime: string;
  summaryEnabled: boolean;
  summaryTime: string;
  missedEnabled: boolean;
}

export interface DayStats {
  date: string;
  trackedSeconds: number;
  plannedSeconds: number;
  completed: number;
  missed: number;
  total: number;
}

export interface StatsDTO {
  from: string;
  to: string;
  days: DayStats[];
  totals: {
    trackedSeconds: number;
    plannedSeconds: number;
    completed: number;
    missed: number;
    total: number;
    completionRate: number; // 0..100
    averageDailyTrackedSeconds: number;
  };
  mostProductiveDay: { date: string; trackedSeconds: number } | null;
  topCategory: { name: string; icon: string; seconds: number } | null;
  categories: { name: string; icon: string; color: string; seconds: number }[];
}
