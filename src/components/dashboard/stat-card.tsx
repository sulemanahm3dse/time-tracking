import { Icon } from '@iconify/react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  icon,
  tone = 'bg-primary/10 text-primary',
}: {
  label: string;
  value: string;
  icon: string;
  tone?: string;
}) {
  return (
    <Card className="py-4 transition-colors hover:border-primary/30">
      <CardContent className="flex items-center gap-3.5 px-4">
        <div className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', tone)}>
          <Icon icon={icon} className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="truncate text-xl font-semibold tabular-nums tracking-tight">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}
