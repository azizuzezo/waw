'use client';

import { useEffect, useState } from 'react';
import type { Clip } from './recorded';
import { useClimb } from './store';

let audio: HTMLAudioElement | null = null;
let current: Clip | null = null;
let frame = 0;
const listeners = new Set<(clip: Clip | null, at: number) => void>();
const tell = (at: number) => listeners.forEach((l) => l(current, at));

export function hush() {
  cancelAnimationFrame(frame);
  audio?.pause();
  current = null;
  useClimb.getState().set({ voice: 0, speaking: false });
  tell(0);
}

function play(clip: Clip) {
  hush();
  audio ??= new Audio();
  const el = audio;
  el.src = clip.src;
  el.onended = hush;
  current = clip;
  const { set } = useClimb.getState();
  const follow = () => {
    // The loudness was measured beforehand, so the beak needs no access to the sound itself.
    set({ voice: el.paused ? 0 : Number(clip.loud[Math.floor(el.currentTime * 20)] ?? 0) / 9 });
    tell(el.currentTime / (clip.loud.length / 20));
    frame = requestAnimationFrame(follow);
  };
  el.play().then(() => { if (current === clip) { set({ speaking: true }); follow(); } }).catch(() => { if (current === clip) hush(); });
}

/** One voice at a time for the whole page. */
export function useVoice(clip: Clip) {
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const listen = (now: Clip | null, where: number) => setAt(now === clip ? where : null);
    listeners.add(listen);
    return () => { listeners.delete(listen); if (current === clip) hush(); };
  }, [clip]);
  return { playing: at !== null, at: at ?? 0, toggle: () => (at === null ? play(clip) : hush()) };
}
