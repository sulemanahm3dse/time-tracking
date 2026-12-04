'use client';

import { CategoryIcon } from '@/components/categories/category-icon';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ActivityForm } from '@/components/activities/activity-form';
import { useApp, type AddDefaults } from '@/components/app-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api, notifyChanged } from '@/lib/api-client';
import { addMinutesToTime } from '@/lib/format';
import { parseQuickAdd } from '@/lib/quick-add';
import { toLocalDateStr, toLocalTimeStr } from '@/lib/time';
import type { ActivityInput } from '@/lib/validations/activity';
import type { ActivityDTO } from '@/types';

export type SheetState =
  | { open: boolean; mode?: 'create'; defaults?: AddDefaults }
  | { open: boolean; mode: 'edit'; activity: ActivityDTO; scope: 'occurrence' | 'series' };

export function ActivitySheet({
  state,
  onOpenChange,
}: {
  state: SheetState;
  onOpenChange: (open: boolean) => void;
}) {
  const { tz, categories, defaultDurationMinutes, defaultReminderMinutes } = useApp();
  const router = useRouter();
  const isEdit = state.mode === 'edit';
  const editing = isEdit ? (state as Extract<SheetState, { mode: 'edit' }>) : null;
  const [scope, setScope] = useState<'occurrence' | 'series'>('occurrence');

  const initial = useMemo<ActivityInput>(() => {
    if (editing) {
      const a = editing.activity;
      const start = new Date(a.startAt);
      return {
        title: a.title,
        description: a.description ?? '',
        notes: a.notes ?? '',
        categoryId: a.category?.id ?? null,
        date: toLocalDateStr(start, tz),
        startTime: toLocalTimeStr(start, tz),
        endTime: toLocalTimeStr(new Date(a.endAt), tz),
        estimatedMinutes: a.estimatedMinutes,
        priority: a.priority,
        reminderMinutes: a.reminderMinutes,
        repeat: a.recurrence,
      };
    }
    const now = new Date();
    const d = (state as { defaults?: AddDefaults }).defaults;
    const nowTime = toLocalTimeStr(now, tz);
    const [h, m] = nowTime.split(':').map(Number);
    const next = Math.min(23 * 60 + 45, Math.ceil((h * 60 + m + 1) / 15) * 15);
    const startTime = d?.startTime ?? `${String(Math.floor(next / 60)).padStart(2, '0')}:${String(next % 60).padStart(2, '0')}`;
    return {
      title: '',
      description: '',
      notes: '',
      categoryId: null,
      date: d?.date ?? toLocalDateStr(now, tz),
      startTime,
      endTime: d?.endTime ?? addMinutesToTime(startTime, defaultDurationMinutes),
      estimatedMinutes: null,
      priority: 'MEDIUM',
      reminderMinutes: defaultReminderMinutes,
      repeat: null,
    };
    // Re-seed whenever the sheet is opened with new input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, tz, defaultDurationMinutes, defaultReminderMinutes]);

  async function save(values: ActivityInput) {
    try {
      if (editing) {
        const effectiveScope = editing.activity.seriesId ? scope : 'occurrence';
        await api(`/api/activities/${encodeURIComponent(editing.activity.id)}?scope=${effectiveScope}`, {
          method: 'PATCH',
          body: values,
        });
        toast.success('Activity updated');
      } else {
        await api('/api/activities', { method: 'POST', body: values });
        toast.success('Activity added');
      }
      onOpenChange(false);
      router.refresh();
      notifyChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save the activity');
    }
  }

  const formKey = `${state.open}-${editing?.activity.id ?? 'new'}-${JSON.stringify((state as { defaults?: AddDefaults }).defaults ?? {})}`;

  return (
    <Sheet open={state.open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{editing ? 'Edit activity' : 'Add activity'}</SheetTitle>
          <SheetDescription>
            {editing ? 'Change the details of this activity.' : 'Type it in one line, or fill in the details.'}
          </SheetDescription>
        </SheetHeader>

        <div className="px-4 pb-6">
          {editing ? (
            <div className="space-y-4">
              {editing.activity.seriesId && (
                <div className="space-y-1.5">
                  <Label>Apply changes to</Label>
                  <Select value={scope} onValueChange={(v) => setScope(v as 'occurrence' | 'series')}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="occurrence">This occurrence only</SelectItem>
                      <SelectItem value="series">The whole series</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <ActivityForm
                key={formKey}
                defaultValues={initial}
                categories={categories}
                defaultDurationMinutes={defaultDurationMinutes}
                submitLabel="Save changes"
                allowRepeat={!editing.activity.seriesId || scope === 'series'}
                onSubmit={save}
                onCancel={() => onOpenChange(false)}
              />
            </div>
          ) : (
            <Tabs defaultValue="quick">
              <TabsList className="mb-4 grid w-full grid-cols-2">
                <TabsTrigger value="quick">Quick add</TabsTrigger>
                <TabsTrigger value="detailed">Detailed</TabsTrigger>
              </TabsList>
              <TabsContent value="quick">
                <QuickAdd onCreate={save} />
              </TabsContent>
              <TabsContent value="detailed">
                <ActivityForm
                  key={formKey}
                  defaultValues={initial}
                  categories={categories}
                  defaultDurationMinutes={defaultDurationMinutes}
                  submitLabel="Add activity"
                  onSubmit={save}
                  onCancel={() => onOpenChange(false)}
                />
              </TabsContent>
            </Tabs>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function QuickAdd({ onCreate }: { onCreate: (values: ActivityInput) => Promise<void> }) {
  const { tz, categories, defaultDurationMinutes, defaultReminderMinutes, hour12 } = useApp();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    const now = new Date();
    return parseQuickAdd(text, {
      today: toLocalDateStr(now, tz),
      nowTime: toLocalTimeStr(now, tz),
      defaultDurationMinutes,
      categories,
    });
  }, [text, tz, defaultDurationMinutes, categories]);

  const category = categories.find((c) => c.id === parsed?.categoryId);
  const fmt = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    if (!hour12) return t;
    return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!parsed) return;
    setBusy(true);
    await onCreate({
      title: parsed.title,
      description: '',
      notes: '',
      categoryId: parsed.categoryId,
      date: parsed.date,
      startTime: parsed.startTime,
      endTime: parsed.endTime,
      estimatedMinutes: parsed.durationMinutes,
      priority: 'MEDIUM',
      reminderMinutes: defaultReminderMinutes,
      repeat: null,
    });
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="quick">What are you doing, and when?</Label>
        <Input
          id="quick"
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Study CS610 7pm 1h"
        />
        <p className="text-xs text-muted-foreground">
          Try “Gym tomorrow 6:30am 45m” or “Standup 14:00 15min”. Add a category name to file it.
        </p>
      </div>
      {parsed && (
        <div className="rounded-lg border bg-muted/40 p-3 text-sm">
          <div className="font-medium">{parsed.title}</div>
          <div className="text-muted-foreground">
            {parsed.date} · {fmt(parsed.startTime)} → {fmt(parsed.endTime)} ({parsed.durationMinutes} min)
            {parsed.usedDefaultTime && ' · no time given, using the next quarter hour'}
          </div>
          {category && (
            <div className="text-muted-foreground">
              <CategoryIcon icon={category.icon} className="size-3.5" /> {category.name}
            </div>
          )}
        </div>
      )}
      <Button type="submit" className="w-full" disabled={!parsed || busy}>
        Add activity
      </Button>
    </form>
  );
}
