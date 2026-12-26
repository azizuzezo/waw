'use client';

import { useEffect, useRef, useState } from 'react';
import { Eraser } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FLAG_H, FLAG_W, paintFlag } from './flags';
import { useClimb, type FlagKind } from './store';

const FLAGS: [FlagKind, string][] = [['waw', 'Your words'], ['indonesia', 'Indonesia'], ['india', 'India'], ['drawn', 'Draw one']];
const INKS = [['Navy', '#10213F'], ['Blue', '#1673E6'], ['Amber', '#FFC44D'], ['Coral', '#F2795A'], ['White', '#FFFFFF']];

function Swatch({ kind }: { kind: FlagKind }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const task = useClimb((s) => (kind === 'waw' ? s.word || s.task : ''));
  const strokes = useClimb((s) => (kind === 'drawn' ? s.strokes : 0));
  useEffect(() => { if (ref.current) paintFlag(ref.current, kind, task, useClimb.getState().drawing); }, [kind, task, strokes]);
  return <canvas ref={ref} width={FLAG_W} height={FLAG_H} aria-hidden className="block aspect-[3/2] w-full rounded-lg ring-1 ring-foreground/15" />;
}

/** Choose the flag at the top, or draw one. It changes on the mountain straight away. */
export function FlagMaker() {
  const { flag, done, set, blow } = useClimb();
  const [ink, setInk] = useState(INKS[2][1]);
  const pad = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);

  const clear = () => {
    const ctx = pad.current?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#1673E6';
    ctx.fillRect(0, 0, FLAG_W, FLAG_H);
    set({ drawing: pad.current, strokes: useClimb.getState().strokes + 1 });
  };
  useEffect(() => { if (!useClimb.getState().drawing) clear(); });
  useEffect(() => () => set({ drawing: null, flag: 'waw' }), [set]);

  const stroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = pad.current?.getContext('2d');
    if (!ctx || !last.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    const to: [number, number] = [((e.clientX - box.left) / box.width) * FLAG_W, ((e.clientY - box.top) / box.height) * FLAG_H];
    ctx.strokeStyle = ink;
    ctx.lineWidth = 58;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(...last.current); ctx.lineTo(...to); ctx.stroke();
    last.current = to;
    set({ strokes: useClimb.getState().strokes + 1 });
  };

  return (
    <div>
      <fieldset>
        <legend className="mb-3 font-semibold">Which flag goes up?</legend>
        <div className="grid grid-cols-4 gap-2.5">
          {FLAGS.map(([kind, name]) => (
            <label key={kind} className={cn('rounded-2xl p-1.5 text-center text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring', flag === kind ? 'bg-foreground text-background' : 'hover:bg-accent')}>
              <input type="radio" name="flag" className="sr-only" checked={flag === kind} onChange={() => set({ flag: kind, word: '' })} />
              <Swatch kind={kind} />
              <span className="mt-1.5 block pb-0.5 leading-tight">{name}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={cn('mt-4 items-center gap-3', flag === 'drawn' ? 'flex' : 'hidden')}>
        <canvas
          ref={pad} width={FLAG_W} height={FLAG_H} role="img" aria-label="Drawing area for your flag. Draw with a mouse, a pen or a finger."
          className="block aspect-[3/2] w-full min-w-0 max-w-[21rem] flex-1 cursor-crosshair touch-none rounded-2xl ring-1 ring-foreground/15"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const box = e.currentTarget.getBoundingClientRect();
            last.current = [((e.clientX - box.left) / box.width) * FLAG_W, ((e.clientY - box.top) / box.height) * FLAG_H];
            stroke(e);
          }}
          onPointerMove={stroke}
          onPointerUp={() => { last.current = null; blow(); }}
          onPointerCancel={() => { last.current = null; }}
        />
        <div className="grid shrink-0 grid-cols-2">
          {INKS.map(([name, value]) => (
            <button key={value} type="button" aria-label={name} aria-pressed={ink === value} onClick={() => setInk(value)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-accent">
              <span className={cn('h-7 w-7 rounded-full ring-1 ring-foreground/25', ink === value && 'outline-2 outline-offset-2 outline-foreground')} style={{ background: value }} />
            </button>
          ))}
          <button type="button" onClick={clear} className="grid h-11 w-11 place-items-center rounded-full hover:bg-accent" aria-label="Clear the flag"><Eraser aria-hidden className="h-5 w-5" /></button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
        <button type="button" onClick={() => { set({ done: false }); set({ done: true }); }} className="inline-flex h-14 items-center rounded-full bg-primary px-7 text-lg font-semibold text-primary-foreground transition-transform active:scale-[0.98]">
          {done ? 'Throw more paper' : 'Mark it done'}
        </button>
        <p role="status" className="font-medium">{done ? 'Done. Look up.' : ''}</p>
      </div>
    </div>
  );
}
