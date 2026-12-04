'use client';

import type { UseFormReturn } from 'react-hook-form';
import { DatePickerField } from '@/components/activities/date-picker-field';
import { Checkbox } from '@/components/ui/checkbox';
import { FormControl, FormDescription, FormField, FormItem, FormLabel } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { isoWeekday } from '@/lib/time';
import type { ActivityInput } from '@/lib/validations/activity';

const REPEATS = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'DAILY', label: 'Daily' },
  { value: 'WEEKDAYS', label: 'Weekdays (Mon–Fri)' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'SPECIFIC_DAYS', label: 'Specific days' },
  { value: 'CUSTOM', label: 'Custom (every N weeks)' },
] as const;

const WEEKDAYS = [
  [1, 'Mon'],
  [2, 'Tue'],
  [3, 'Wed'],
  [4, 'Thu'],
  [5, 'Fri'],
  [6, 'Sat'],
  [7, 'Sun'],
] as const;

/** Reusable recurrence rule selector (frequency, weekdays, interval, end date). */
export function RecurrenceFields({ form }: { form: UseFormReturn<ActivityInput> }) {
  const repeat = form.watch('repeat');

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <FormField
        control={form.control}
        name="repeat"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Repeat</FormLabel>
            <Select
              value={field.value?.freq ?? 'none'}
              onValueChange={(v) => {
                if (v === 'none') return field.onChange(null);
                const needsDays = v === 'SPECIFIC_DAYS' || v === 'CUSTOM';
                field.onChange({
                  freq: v,
                  interval: field.value?.interval ?? 1,
                  byWeekday: needsDays
                    ? field.value?.byWeekday?.length
                      ? field.value.byWeekday
                      : [isoWeekday(form.getValues('date'))]
                    : [],
                  until: field.value?.until ?? null,
                });
              }}
            >
              <FormControl>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {REPEATS.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormDescription>
              Recurring activities are stored as one rule, not as many rows.
            </FormDescription>
          </FormItem>
        )}
      />

      {repeat && (repeat.freq === 'SPECIFIC_DAYS' || repeat.freq === 'CUSTOM') && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-3">
            {WEEKDAYS.map(([n, label]) => (
              <label key={n} className="flex items-center gap-1.5 text-sm">
                <Checkbox
                  checked={repeat.byWeekday.includes(n)}
                  onCheckedChange={(checked) =>
                    form.setValue(
                      'repeat',
                      {
                        ...repeat,
                        byWeekday: checked
                          ? [...repeat.byWeekday, n]
                          : repeat.byWeekday.filter((d) => d !== n),
                      },
                      { shouldValidate: true },
                    )
                  }
                />
                {label}
              </label>
            ))}
          </div>
          {form.formState.errors.repeat?.byWeekday && (
            <p className="text-sm text-destructive">Pick at least one weekday</p>
          )}
        </div>
      )}

      {repeat?.freq === 'CUSTOM' && (
        <div className="flex items-center gap-2 text-sm">
          <Label>Every</Label>
          <Input
            type="number"
            min={1}
            max={52}
            className="w-20"
            value={repeat.interval}
            onChange={(e) =>
              form.setValue('repeat', { ...repeat, interval: Math.max(1, Number(e.target.value) || 1) })
            }
          />
          <span>week(s)</span>
        </div>
      )}

      {repeat && (
        <div className="space-y-1.5">
          <Label>Repeat until (optional)</Label>
          <DatePickerField
            clearable
            placeholder="Forever"
            value={repeat.until}
            onChange={(v) => form.setValue('repeat', { ...repeat, until: v })}
          />
        </div>
      )}
    </div>
  );
}
