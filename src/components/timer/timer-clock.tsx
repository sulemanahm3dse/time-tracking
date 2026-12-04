import { formatClock } from '@/lib/format';
import { totalSeconds } from '@/lib/timer';
import { cn } from '@/lib/utils';
import type { SessionDTO } from '@/types';

/** Pure display: elapsed time derived from stored session timestamps and the corrected "now". */
export function TimerClock({
  sessions,
  now,
  className,
}: {
  sessions: SessionDTO[];
  now: number;
  className?: string;
}) {
  return (
    <span className={cn('font-mono text-4xl font-semibold tabular-nums tracking-tight', className)}>
      {formatClock(totalSeconds(sessions, now))}
    </span>
  );
}
