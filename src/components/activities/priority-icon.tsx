import { Icon } from '@iconify/react';
import { cn } from '@/lib/utils';
import type { Priority } from '@/types';

const PRIORITY_CONFIG: Record<Priority, { icon: string; className: string }> = {
  LOW: { icon: 'solar:alt-arrow-down-linear', className: 'text-muted-foreground' },
  MEDIUM: { icon: 'solar:minus-circle-linear', className: 'text-amber-500' },
  HIGH: { icon: 'solar:alt-arrow-up-linear', className: 'text-rose-500' },
};

/** Renders a semantic Solar icon for an activity's priority level. */
export function PriorityIcon({ priority, className }: { priority: Priority; className?: string }) {
  const { icon, className: tone } = PRIORITY_CONFIG[priority];
  return <Icon icon={icon} className={cn('size-4 shrink-0', tone, className)} />;
}
