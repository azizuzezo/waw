'use client';

import { useEffect, useRef, useState } from 'react';
import { Wind } from 'lucide-react';
import { useThemeSwitch } from '@/components/ui/theme-toggle';
import { cn } from '@/lib/utils';
import { FINALE, SUMMIT, type ClimbScene } from './scene';
import { useClimb } from './store';

const HOURS = [6.75, 7, 9.75, 12.5, 15.5, 18, 18.5];
const HANDS_OFF = 'a, button, input, label, summary, header, [data-card]';

/** The clock of the climb at a point between two stops. */
function clockAt(stage: number) {
  const i = Math.min(HOURS.length - 2, Math.floor(stage));
  const h = HOURS[i] + (HOURS[i + 1] - HOURS[i]) * Math.min(1, stage - i);
  const minutes = Math.round((h * 60) / 5) * 5;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/**
 * One canvas behind the whole page. It stays in place during the climb, leaves
 * with it, and comes back for the last screen. Cards mark their stop with
 * data-stop; the scene is at a stop while its card is near the middle.
 */
export default function ClimbCanvas() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const scene = useRef<ClimbScene | null>(null);
  const { isDark } = useThemeSwitch();
  const dark = useRef(isDark);
  const [ready, setReady] = useState(false);
  const [bar, setBar] = useState<'climb' | 'finale' | null>(null);
  const still = useClimb((s) => s.still);
  const set = useClimb((s) => s.set);

  useEffect(() => { dark.current = isDark; scene.current?.dark(isDark); }, [isDark]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let gone = false;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const events = new AbortController();
    const { signal } = events;

    const follow = (jump = false) => {
      const vh = window.innerHeight, middle = vh / 2;
      const climb = document.querySelector('[data-climb]')?.getBoundingClientRect();
      const finale = document.querySelector('[data-finale]')?.getBoundingClientRect();
      if (!climb || !finale) return;
      const last = finale.top < vh;
      const shift = last ? (finale.top > 0 ? finale.top : Math.min(0, finale.bottom - vh)) : Math.min(0, climb.bottom - vh);
      const on = Math.abs(shift) < vh;
      el.style.transform = `translateY(${shift}px)`;
      el.style.visibility = on ? '' : 'hidden';
      scene.current?.visible(on);

      let stage = 0;
      if (last) stage = FINALE;
      else {
        // Fully at a stop while the card covers the middle, on the way in the gap between two cards.
        const cards = [...document.querySelectorAll<HTMLElement>('[data-stop]')].map((c) => c.getBoundingClientRect());
        const pad = vh * 0.12;
        cards.forEach((card, i) => {
          if (card.top - pad <= middle) stage = i;
          else if (i > 0 && cards[i - 1].bottom + pad < middle) stage = i - 1 + (middle - cards[i - 1].bottom - pad) / Math.max(1, card.top - cards[i - 1].bottom - pad * 2);
        });
        stage = Math.min(SUMMIT, stage);
      }
      if (clock.current) clock.current.textContent = clockAt(Math.min(SUMMIT, stage));
      setBar(last ? (Math.abs(shift) < 1 ? 'finale' : null) : shift > -vh * 0.4 ? 'climb' : null);
      scene.current?.stage(stage, jump || !on);
    };

    window.addEventListener('scroll', () => follow(), { passive: true, signal });
    window.addEventListener('resize', () => { scene.current?.resize(); follow(); }, { signal });

    let from: { x: number; y: number; moved: boolean } | null = null;
    window.addEventListener('pointerdown', (e) => {
      if (e.button === 0 && e.target instanceof Element && !e.target.closest(HANDS_OFF)) from = { x: e.clientX, y: e.clientY, moved: false };
    }, { signal });
    window.addEventListener('pointermove', (e) => {
      const world = scene.current;
      if (!world || el.style.visibility === 'hidden') return;
      if (e.pointerType === 'mouse') world.point((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
      if (from) {
        const dx = e.clientX - from.x;
        if (from.moved || (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - from.y))) {
          if (!from.moved) { from.moved = true; document.body.style.userSelect = 'none'; window.getSelection()?.removeAllRanges(); }
          world.drag(dx);
          from.x = e.clientX;
        }
      } else if (e.pointerType === 'mouse' && e.target instanceof Element) {
        document.documentElement.style.cursor = !e.target.closest(HANDS_OFF) && world.pick(e.clientX, e.clientY - el.getBoundingClientRect().top) ? 'pointer' : '';
      }
    }, { passive: true, signal });
    const release = (e: PointerEvent) => {
      document.body.style.userSelect = '';
      if (from && !from.moved && e.type === 'pointerup' && el.style.visibility !== 'hidden') {
        const what = scene.current?.pick(e.clientX, e.clientY - el.getBoundingClientRect().top);
        if (what === 'flag') useClimb.getState().blow();
        if (what === 'bell') scene.current?.ring();
        if (what === 'bird') scene.current?.touch();
      }
      from = null;
    };
    window.addEventListener('pointerup', release, { signal });
    window.addEventListener('pointercancel', release, { signal });

    // three.js is only fetched here, after the page itself can be read and used.
    import('./scene')
      .then(({ createScene }) => (gone ? null : createScene(el, { calm, dark: dark.current, onReady: () => setReady(true) })))
      .then((made) => {
        if (!made) return;
        if (gone) return made.dispose();
        scene.current = made;
        made.dark(dark.current);
        follow(true);
      })
      .catch((error) => console.warn('The mountain could not be drawn, the page works without it.', error));
    follow();

    return () => {
      gone = true;
      events.abort();
      document.documentElement.style.cursor = '';
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  return (
    <>
      <canvas ref={canvas} aria-hidden className={cn('climb-canvas pointer-events-none fixed inset-x-0 top-0 z-[1] h-lvh w-full transition-opacity duration-700', ready ? 'opacity-100' : 'opacity-0')} />
      {ready && (
        <div className={cn('fixed bottom-4 left-4 z-[3] flex items-center gap-1 rounded-full bg-[#10213F] p-1 text-white transition-[opacity,translate] duration-300 sm:bottom-6 sm:left-8 lg:left-auto lg:right-8', !bar && 'pointer-events-none translate-y-4 opacity-0')} inert={!bar}>
          <span ref={clock} aria-hidden className={cn('w-[4.6rem] text-center text-lg font-semibold tabular-nums', bar === 'finale' && 'hidden')}>{clockAt(0)}</span>
          <button type="button" aria-pressed={still} onClick={() => set({ still: !still })} className="inline-flex h-11 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            <Wind aria-hidden className="h-4 w-4" />{still ? 'Let it blow' : 'Hold the wind'}
          </button>
        </div>
      )}
    </>
  );
}
