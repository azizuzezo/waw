'use client';

import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BLOCKS, HEARD, IS_BILL, NOTES, TASKS, type Clip } from './recorded';
import { useClimb } from './store';
import { hush, useVoice } from './voice';

const HUES = ['bg-[#ffb21f]', 'bg-[#1673e6]', 'bg-[#f2795a]'];
const percent = (n: number) => `${Math.round(n * 100)}%`;

/** Runs once, the first time the element is properly on screen. */
function useSeen(run: () => (() => void) | void) {
  const ref = useRef<HTMLDivElement>(null);
  const job = useRef(run);
  useEffect(() => {
    let stop: (() => void) | void;
    const watch = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      watch.disconnect();
      stop = job.current();
    }, { threshold: 0.35 });
    if (ref.current) watch.observe(ref.current);
    return () => { watch.disconnect(); stop?.(); };
  }, []);
  return ref;
}

function Player({ clip, label }: { clip: Clip; label: string }) {
  const { playing, at, toggle } = useVoice(clip);
  const bars = 44, each = clip.loud.length / bars;
  const box = useRef<HTMLDivElement>(null);
  // Nobody wants a voice from a card that has scrolled away.
  useEffect(() => {
    if (!playing || !box.current) return;
    const watch = new IntersectionObserver(([e]) => { if (!e.isIntersecting) hush(); });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [playing]);
  return (
    <div ref={box} className="flex items-center gap-4 rounded-full bg-secondary p-2 pr-6">
      <button type="button" onClick={toggle} aria-label={playing ? `Stop: ${label}` : `Play: ${label}`} className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95">
        {playing ? <Pause aria-hidden className="h-6 w-6 fill-current" /> : <Play aria-hidden className="ml-0.5 h-6 w-6 fill-current" />}
      </button>
      <div aria-hidden className="flex h-11 min-w-0 flex-1 items-center gap-[2px]">
        {Array.from({ length: bars }, (_, i) => {
          const loud = Math.max(...clip.loud.slice(Math.floor(i * each), Math.floor((i + 1) * each) || 1).split('').map(Number));
          return <span key={i} className={cn('min-h-1 flex-1 rounded-full', playing && i / bars <= at ? 'bg-primary' : 'bg-foreground/25')} style={{ height: `${12 + loud * 9.5}%` }} />;
        })}
      </div>
    </div>
  );
}

/** Saaras: a voice note in two languages, written down. */
export function Hear() {
  const { playing, at } = useVoice(HEARD.clip);
  const words = HEARD.text.split(' ');
  return (
    <>
      <Player clip={HEARD.clip} label="the voice note" />
      <p lang="hi" className="mt-5 text-xl font-medium leading-relaxed">
        {words.map((w, i) => <span key={i} className={cn('transition-colors duration-150', playing && i / words.length > at && 'text-foreground/35')}>{w} </span>)}
      </p>
      <p className="mt-3 text-muted-foreground">In short: the electricity bill by the 30th, a reply about the lease, and a plumber who still has not been called.</p>
    </>
  );
}

/** Token Factory: the sentence falls apart into tasks, and each one lands on the mountain as a sign. */
export function Split() {
  const { found, set } = useClimb();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const run = () => {
    timers.current.forEach(clearTimeout);
    set({ found: 0 });
    timers.current = TASKS.map((_, i) => setTimeout(() => set({ found: i + 1 }), 450 + i * 520));
    return () => timers.current.forEach(clearTimeout);
  };
  const ref = useSeen(run);
  return (
    <div ref={ref}>
      <ol className="space-y-2.5">
        {TASKS.map((t, i) => (
          <li key={t.title} className={cn('rounded-3xl bg-secondary px-5 py-4 transition-[opacity,translate] duration-300', found > i ? '' : 'climb-wait')}>
            <p className="flex items-baseline justify-between gap-3 text-lg font-semibold leading-tight">{t.title}{t.due && <span className="shrink-0 rounded-full bg-mark px-3 py-0.5 text-sm text-mark-foreground">30 Dec</span>}</p>
            <p className="mt-1 leading-snug text-muted-foreground">{t.step}</p>
          </li>
        ))}
      </ol>
      <button type="button" onClick={run} className="mt-4 h-11 rounded-full px-4 font-semibold hover:bg-accent">Find them again</button>
    </div>
  );
}

/** Prism: the same question for every task, a likelihood for an answer. */
export function Weigh() {
  const { asked, set } = useClimb();
  return (
    <div>
      <p className="min-h-[5.2em] rounded-3xl bg-secondary px-5 py-4 text-lg font-semibold leading-snug sm:min-h-[4.6em]">Would it cause real harm if &ldquo;{TASKS[asked].title}&rdquo; waited until next week?</p>
      <div role="group" aria-label="Ask about" className="mt-4 space-y-1">
        {TASKS.map((t, i) => (
          <button key={t.title} type="button" aria-pressed={asked === i} onClick={() => set({ asked: i })} onPointerEnter={(e) => { if (e.pointerType === 'mouse') set({ asked: i }); }} className={cn('block w-full rounded-2xl px-4 py-3 text-left transition-colors', asked === i ? 'bg-accent' : 'hover:bg-secondary')}>
            <span className="flex justify-between gap-4 font-semibold"><span>{t.title}</span><span className="tabular-nums">{percent(t.harm)}</span></span>
            <span aria-hidden className="mt-2 block h-3 overflow-hidden rounded-full bg-foreground/10"><span className={cn('block h-full rounded-full', HUES[i])} style={{ width: percent(t.harm) }} /></span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Document AI: the blocks it found on the page, in the order it read them. */
export function Read() {
  const { read, set } = useClimb();
  const [picked, setPicked] = useState(6);
  const frame = useRef(0);
  const run = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return set({ read: 1 });
    const start = performance.now();
    cancelAnimationFrame(frame.current);
    const go = (now: number) => {
      const u = Math.min(1, Math.max(0, now - start) / 2600);
      set({ read: u });
      if (u < 1) frame.current = requestAnimationFrame(go);
    };
    frame.current = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame.current);
  };
  const ref = useSeen(run);
  return (
    <div ref={ref} className="grid grid-cols-[1.1fr_1fr] items-start gap-4 sm:gap-6">
      <div className="relative overflow-hidden rounded-xl bg-white ring-1 ring-foreground/15">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/shots/bill.webp" alt="A sample electricity bill" width={640} height={882} className="block h-auto w-full" loading="lazy" />
        {BLOCKS.map((b, i) => {
          const [x1, y1, x2, y2] = b.box;
          return (
            <button
              key={i} type="button" aria-label={`Block ${i + 1}: ${b.text}`} aria-pressed={picked === i} onClick={() => setPicked(i)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setPicked(i); }}
              className={cn('absolute rounded-[4px] border-2 transition-[opacity,background-color] duration-200', picked === i ? 'border-[#0b7d61] bg-[#19c79b]/30' : 'border-[#19c79b] hover:bg-[#19c79b]/15', read < y1 && 'opacity-0')}
              style={{ left: `${x1 * 100 - 1}%`, top: `${y1 * 100 - 0.6}%`, width: `${(x2 - x1) * 100 + 2}%`, height: `${(y2 - y1) * 100 + 1.2}%` }}
            />
          );
        })}
        {read > 0 && read < 1 && <span aria-hidden className="absolute inset-x-0 h-1 bg-[#19c79b]" style={{ top: `${read * 100}%` }} />}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-muted-foreground">Block {picked + 1} of {BLOCKS.length} says</p>
        <p role="status" className="mt-1 min-h-[8.5em] whitespace-pre-line break-words font-semibold leading-snug">{BLOCKS[picked].text}</p>
        <p className="mt-3 rounded-2xl bg-secondary px-4 py-3 leading-snug"><span className="block text-2xl font-semibold tabular-nums">{percent(IS_BILL)}</span>sure it is a bill, says Prism</p>
        <button type="button" onClick={run} className="-ml-4 mt-2 h-11 rounded-full px-4 font-semibold hover:bg-accent">Read it again</button>
      </div>
    </div>
  );
}

/** Mayura and Bulbul: the same note in five languages. The flag changes along with it. */
export function Speak() {
  const { set, blow } = useClimb();
  const [open, setOpen] = useState(1);
  const note = NOTES[open];
  return (
    <div>
      <div role="group" aria-label="Language" className="mb-4 flex flex-wrap gap-1.5">
        {NOTES.map((n, i) => (
          <button key={n.code} type="button" aria-pressed={open === i} aria-label={n.name} onClick={() => { setOpen(i); set({ word: n.done, flag: 'waw' }); blow(); }} className={cn('h-11 rounded-full px-4 font-semibold transition-colors', open === i ? 'bg-foreground text-background' : 'bg-secondary hover:bg-accent')}>
            <span lang={n.code}>{n.own}</span>
          </button>
        ))}
      </div>
      <Player key={note.code} clip={note.clip} label={`the note in ${note.name}`} />
      <p lang={note.code} className="mt-5 min-h-[8.2em] text-lg font-medium leading-relaxed">{note.text}</p>
    </div>
  );
}
