'use client';

import { Icon } from '@iconify/react';
import { useState } from 'react';
import { resolveSolarIcon } from '@/components/categories/category-icon';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

const CATEGORY_ICONS = [
  'solar:laptop-linear',
  'solar:code-linear',
  'solar:book-2-linear',
  'solar:case-minimalistic-linear',
  'solar:users-group-rounded-linear',
  'solar:running-linear',
  'solar:user-linear',
  'solar:target-linear',
  'solar:palette-linear',
  'solar:music-note-linear',
  'solar:home-2-linear',
  'solar:bolt-linear',
  'solar:heart-linear',
  'solar:cup-hot-linear',
  'solar:dumbbell-linear',
  'solar:cart-large-linear',
  'solar:camera-linear',
  'solar:gamepad-linear',
  'solar:pen-linear',
  'solar:tag-linear',
];

/** Visual Solar icon picker for category creation and editing. */
export function CategoryIconPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (icon: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = resolveSolarIcon(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="w-full justify-center px-2" aria-label="Pick icon">
          <Icon icon={current} className="size-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-2" align="start">
        <div className="grid grid-cols-5 gap-1">
          {CATEGORY_ICONS.map((icon) => (
            <Button
              key={icon}
              type="button"
              variant="ghost"
              size="icon"
              className={cn('size-10', current === icon && 'bg-accent text-accent-foreground')}
              onClick={() => {
                onChange(icon);
                setOpen(false);
              }}
            >
              <Icon icon={icon} className="size-5" />
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
