export const pad = (n: number) => String(n).padStart(2, '0');

/** 4325 -> "01:12:05" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** 15900 -> "4h 25m", 600 -> "10m" */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.round(Math.max(0, totalSeconds) / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${pad(m)}m` : `${m}m`;
}

/** Wall-clock time in the user's zone, e.g. "10:00 AM" or "10:00". */
export function formatTime(date: Date | string | number, tz: string, hour12: boolean): string {
  return (
    new Intl.DateTimeFormat('en-US', {
      hour: hour12 ? 'numeric' : '2-digit',
      minute: '2-digit',
      hour12,
      timeZone: tz,
    })
      .format(new Date(date))
      // Newer ICU versions put a narrow no-break space before AM/PM; normalise it so output is
      // identical everywhere (notifications, tests, UI).
      .replace(/[  ]/g, ' ')
  );
}

export function formatTimeRange(
  start: Date | string,
  end: Date | string,
  tz: string,
  hour12: boolean,
): string {
  return `${formatTime(start, tz, hour12)} – ${formatTime(end, tz, hour12)}`;
}

export function formatDateLong(date: Date | string | number, tz: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: tz,
  }).format(new Date(date));
}

export function formatDateShort(date: Date | string | number, tz: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: tz,
  }).format(new Date(date));
}

export function localHour(date: Date | string | number, tz: string): number {
  const h = parseInt(
    new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: tz }).format(
      new Date(date),
    ),
    10,
  );
  return h % 24;
}

export function greetingFor(hour: number): string {
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** "HH:mm" + minutes, clamped to the same day. */
export function addMinutesToTime(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number);
  const total = Math.min(23 * 60 + 59, Math.max(0, h * 60 + m + minutes));
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}
