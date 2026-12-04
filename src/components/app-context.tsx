'use client';

import { createContext, useContext } from 'react';
import type { ActivityDTO, CategoryDTO } from '@/types';

export interface AddDefaults {
  date?: string;
  startTime?: string;
  endTime?: string;
}

export interface AppContextValue {
  user: { id: string; email: string; name: string | null };
  tz: string;
  hour12: boolean;
  /** 0 = Sunday ... 6 = Saturday */
  firstDayOfWeek: number;
  defaultDurationMinutes: number;
  defaultReminderMinutes: number | null;
  categories: CategoryDTO[];
  openAdd: (defaults?: AddDefaults) => void;
  openEdit: (activity: ActivityDTO, scope?: 'occurrence' | 'series') => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppShell>');
  return ctx;
}
