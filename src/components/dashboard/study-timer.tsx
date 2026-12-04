'use client';

import { Icon } from '@iconify/react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';

type Mode = 'focus' | 'short' | 'long';

const STORAGE_KEY = 'time-tracker:study-timer';

const MODES: Record<Mode, { label: string; seconds: number; icon: string }> = {
  focus: { label: 'Focus', seconds: 25 * 60, icon: 'solar:book-2-linear' },
  short: { label: 'Short Break', seconds: 5 * 60, icon: 'solar:cup-hot-linear' },
  long: { label: 'Long Break', seconds: 15 * 60, icon: 'solar:sofa-linear' },
};

interface TimerState {
  mode: Mode;
  secondsLeft: number;
  running: boolean;
  endAt: number | null;
  sessions: number;
  muted: boolean;
}

const DEFAULT_STATE: TimerState = {
  mode: 'focus',
  secondsLeft: MODES.focus.seconds,
  running: false,
  endAt: null,
  sessions: 0,
  muted: false,
};

function loadTimerState(): TimerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const saved = JSON.parse(raw) as Partial<TimerState>;
    const mode: Mode = saved.mode && saved.mode in MODES ? saved.mode : 'focus';
    const muted = Boolean(saved.muted);
    let sessions = Number(saved.sessions) || 0;

    if (saved.running && saved.endAt) {
      const remaining = Math.ceil((saved.endAt - Date.now()) / 1000);
      if (remaining > 0) {
        return { mode, secondsLeft: remaining, running: true, endAt: saved.endAt, sessions, muted };
      }
      if (mode === 'focus') sessions += 1;
      return { mode, secondsLeft: 0, running: false, endAt: null, sessions, muted };
    }

    const secondsLeft =
      typeof saved.secondsLeft === 'number' && saved.secondsLeft >= 0
        ? saved.secondsLeft
        : MODES[mode].seconds;
    return { mode, secondsLeft, running: false, endAt: null, sessions, muted };
  } catch {
    return DEFAULT_STATE;
  }
}

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function playChime() {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.15, now + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.18 + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.18);
      osc.stop(now + i * 0.18 + 0.4);
    });
  } catch {
    // Ignore if AudioContext is blocked
  }
}

/** Pomodoro-style study timer with localStorage persistence, progress bar, chime, and tab countdown. */
export function StudyTimer() {
  const [state, setState] = useState<TimerState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadTimerState());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, hydrated]);

  useEffect(() => {
    if (!state.running || !state.endAt) return;
    const id = setInterval(() => {
      setState((prev) => {
        if (!prev.running || !prev.endAt) return prev;
        const remaining = Math.ceil((prev.endAt - Date.now()) / 1000);
        if (remaining <= 0) {
          if (!prev.muted) playChime();
          if (prev.mode === 'focus') {
            toast.success('Focus session complete! Time for a break.');
            return { ...prev, running: false, endAt: null, secondsLeft: 0, sessions: prev.sessions + 1 };
          }
          toast.info('Break is over. Ready to focus?');
          return { ...prev, running: false, endAt: null, secondsLeft: 0 };
        }
        return { ...prev, secondsLeft: remaining };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [state.running, state.endAt]);

  useEffect(() => {
    if (!state.running) return;
    const prevTitle = document.title;
    document.title = `${formatClock(state.secondsLeft)} · ${MODES[state.mode].label} — Time Tracker`;
    return () => {
      document.title = prevTitle;
    };
  }, [state.running, state.secondsLeft, state.mode]);

  function toggleRunning() {
    setState((prev) => {
      if (prev.running) {
        return { ...prev, running: false, endAt: null };
      }
      const secs = prev.secondsLeft > 0 ? prev.secondsLeft : MODES[prev.mode].seconds;
      return { ...prev, running: true, secondsLeft: secs, endAt: Date.now() + secs * 1000 };
    });
  }

  function selectMode(next: Mode) {
    setState((prev) => ({
      ...prev,
      mode: next,
      running: false,
      endAt: null,
      secondsLeft: MODES[next].seconds,
    }));
  }

  function reset() {
    setState((prev) => ({
      ...prev,
      running: false,
      endAt: null,
      secondsLeft: MODES[prev.mode].seconds,
    }));
  }

  const total = MODES[state.mode].seconds;
  const progress = Math.round(((total - state.secondsLeft) / total) * 100);

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="flex-row items-center justify-between space-y-0 px-4 pb-0">
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon icon={MODES[state.mode].icon} className="size-4 text-primary" />
          Study Timer
        </CardTitle>
        <div className="flex items-center gap-2">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setState((prev) => ({ ...prev, muted: !prev.muted }))}
            aria-label={state.muted ? 'Unmute chime' : 'Mute chime'}
          >
            <Icon icon={state.muted ? 'solar:volume-cross-linear' : 'solar:volume-loud-linear'} className="size-4" />
          </Button>
          <Badge variant="secondary" className="tabular-nums">
            {state.sessions} {state.sessions === 1 ? 'session' : 'sessions'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 px-4">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(MODES) as Mode[]).map((m) => (
            <Button
              key={m}
              size="sm"
              variant={state.mode === m ? 'default' : 'outline'}
              onClick={() => selectMode(m)}
            >
              {MODES[m].label}
            </Button>
          ))}
        </div>

        <Progress value={progress} />

        <div className="flex items-center justify-between gap-4">
          <span className="font-mono text-4xl font-semibold tabular-nums tracking-tight">
            {formatClock(state.secondsLeft)}
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={toggleRunning}>
              <Icon icon={state.running ? 'solar:pause-linear' : 'solar:play-linear'} />
              {state.running ? 'Pause' : 'Start'}
            </Button>
            <Button size="sm" variant="outline" onClick={reset} aria-label="Reset timer">
              <Icon icon="solar:restart-linear" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
