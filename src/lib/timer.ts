// Pure timer math. The database stores timestamps only; elapsed time is *derived* from them,
// so it stays correct across refreshes, sleep, tab throttling and device switches.
// A session starts on start/resume and ends on pause/stop/complete ("pausedAt" == a session's endedAt,
// "resumedAt" == the next session's startedAt).

export type TimeLike = Date | string | number;

export interface SessionLike {
  startedAt: TimeLike;
  endedAt: TimeLike | null;
}

const ms = (t: TimeLike) => new Date(t).getTime();

export function sessionSeconds(s: SessionLike, nowMs: number): number {
  const end = s.endedAt ? ms(s.endedAt) : nowMs;
  return Math.max(0, Math.floor((end - ms(s.startedAt)) / 1000));
}

export function totalSeconds(sessions: SessionLike[], nowMs: number): number {
  return sessions.reduce((sum, s) => sum + sessionSeconds(s, nowMs), 0);
}

export type TimerState = 'idle' | 'running' | 'paused';

export function timerState(sessions: SessionLike[]): TimerState {
  if (sessions.length === 0) return 'idle';
  return sessions.some((s) => !s.endedAt) ? 'running' : 'paused';
}
