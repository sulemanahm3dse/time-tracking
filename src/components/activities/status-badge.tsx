import { Icon } from '@iconify/react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { DisplayStatus } from '@/types';

const CONFIG: Record<DisplayStatus, { label: string; icon: string; className: string }> = {
  PENDING: { label: 'Pending', icon: 'solar:clock-circle-linear', className: 'bg-muted text-muted-foreground' },
  ACTIVE: { label: 'Active', icon: 'solar:play-circle-linear', className: 'bg-primary text-primary-foreground' },
  PAUSED: { label: 'Paused', icon: 'solar:pause-circle-linear', className: 'bg-amber-500/15 text-amber-700 dark:text-amber-400' },
  COMPLETED: { label: 'Completed', icon: 'solar:check-circle-linear', className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' },
  MISSED: { label: 'Missed', icon: 'solar:alarm-remove-linear', className: 'bg-destructive/15 text-destructive' },
  CANCELLED: { label: 'Cancelled', icon: 'solar:forbidden-circle-linear', className: 'bg-muted text-muted-foreground line-through' },
};

export function StatusBadge({ status, className }: { status: DisplayStatus; className?: string }) {
  const { label, icon, className: tone } = CONFIG[status];
  return (
    <Badge variant="secondary" className={cn('gap-1 border-0', tone, className)}>
      <Icon icon={icon} className="size-3" /> {label}
    </Badge>
  );
}

export const STATUS_DOT: Record<DisplayStatus, string> = {
  PENDING: 'bg-muted-foreground/50',
  ACTIVE: 'bg-primary animate-pulse',
  PAUSED: 'bg-amber-500',
  COMPLETED: 'bg-emerald-500',
  MISSED: 'bg-destructive',
  CANCELLED: 'bg-muted-foreground/30',
};
