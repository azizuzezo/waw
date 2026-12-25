'use client';

import { useEffect, useState } from 'react';

/** Seconds that run down to zero. Counts against the clock, so a sleeping tab stays right. */
export function useCountdown(from: number) {
  const [left, setLeft] = useState(from);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const running = endsAt !== null;

  useEffect(() => {
    if (endsAt === null) return;
    const id = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0) setEndsAt(null);
    }, 250);
    return () => clearInterval(id);
  }, [endsAt]);

  return {
    left,
    running,
    clock: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`,
    start: () => setEndsAt(Date.now() + left * 1000),
    pause: () => setEndsAt(null),
    reset: () => { setEndsAt(null); setLeft(from); },
  };
}
