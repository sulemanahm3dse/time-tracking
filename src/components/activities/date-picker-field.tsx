'use client';

import { format, parseISO } from 'date-fns';
import { Icon } from '@iconify/react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

/** "yyyy-MM-dd" <-> shadcn Calendar in a Popover. */
export function DatePickerField({
  value,
  onChange,
  placeholder = 'Pick a date',
  clearable = false,
  className,
}: {
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  placeholder?: string;
  clearable?: boolean;
  className?: string;
}) {
  const date = value ? parseISO(value) : undefined;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn('w-full justify-start font-normal', !date && 'text-muted-foreground', className)}
        >
          <Icon icon="solar:calendar-linear" />
          <span className="flex-1 text-left">{date ? format(date, 'EEE, MMM d, yyyy') : placeholder}</span>
          {clearable && date && (
            <Icon icon="solar:close-circle-linear"
              className="size-4 opacity-60 hover:opacity-100"
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
            />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={date}
          defaultMonth={date}
          onSelect={(d) => d && onChange(format(d, 'yyyy-MM-dd'))}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}
