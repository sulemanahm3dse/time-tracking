import { Icon } from '@iconify/react';
import { cn } from '@/lib/utils';

const EMOJI_TO_SOLAR: Record<string, string> = {
  '💻': 'solar:laptop-linear',
  '📚': 'solar:book-2-linear',
  '💼': 'solar:case-minimalistic-linear',
  '🤝': 'solar:users-group-rounded-linear',
  '🏃': 'solar:running-linear',
  '👤': 'solar:user-linear',
  '📌': 'solar:pin-linear',
  '🎯': 'solar:target-linear',
  '🎨': 'solar:palette-linear',
  '🎵': 'solar:music-note-linear',
  '🏠': 'solar:home-2-linear',
  '⚡': 'solar:bolt-linear',
};

export function resolveSolarIcon(icon?: string | null): string {
  if (!icon) return 'solar:tag-linear';
  if (icon.includes(':')) return icon;
  return EMOJI_TO_SOLAR[icon] ?? 'solar:tag-linear';
}

/** Renders a category's Iconify icon (automatically mapping legacy emojis to Solar icons). */
export function CategoryIcon({ icon, className }: { icon?: string | null; className?: string }) {
  return <Icon icon={resolveSolarIcon(icon)} className={cn('size-4 shrink-0', className)} />;
}
