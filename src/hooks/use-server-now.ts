'use client';

import { useEffect, useState } from 'react';

/**
 * A ticking "now" (epoch ms) corrected for device clock skew using the server time that rendered
 * the page. setInterval only repaints: every displayed duration is derived from stored timestamps,
 * so a throttled tab or a sleeping laptop catches up instantly on the next tick / focus.
 */
export function useServerNow(serverNowIso: string, enabled = true): number {
  const base = Date.parse(serverNowIso);
  const [now, setNow] = useState(base); // same value on server and client -> no hydration mismatch

  useEffect(() => {
    const offset = base - Date.now();
    const tick = () => setNow(Date.now() + offset);
    tick();
    if (!enabled) return;
    const id = setInterval(tick, 1000);
    const onVisible = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', tick);
    };
  }, [base, enabled]);

  return now;
}
