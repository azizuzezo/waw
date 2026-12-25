'use client';

import { WMark } from '@/components/ui/block';
import { useCountdown } from './useCountdown';

const BUTTON = 'inline-flex h-12 items-center rounded-full px-6 font-semibold transition-transform active:scale-[0.98]';

/** The focus screen, small. The clock really runs. */
export function FiveMinutes() {
  const { left, running, clock, start, pause, reset } = useCountdown(300);
  return (
    <div className="tone-blue relative overflow-hidden rounded-4xl p-6 sm:p-9">
      <WMark className="absolute -bottom-24 -right-20 w-[28rem] max-w-none text-[color:var(--shape)]" />
      <p className="relative text-lg font-semibold">Pay the hosting invoice</p>
      <p role="timer" className="display relative my-6 text-[clamp(6.5rem,15vw,12.5rem)] leading-[0.9] tracking-[-0.06em] tabular-nums">{clock}</p>
      <p className="relative max-w-sm text-xl font-semibold leading-snug">{left === 0 ? 'Time is up. Stop here, or keep going now that you have started.' : 'Open the invoice email and copy the payment number'}</p>
      <div className="relative mt-7 flex flex-wrap gap-2.5">
        <button type="button" onClick={left === 0 ? reset : running ? pause : start} className={`${BUTTON} bg-primary text-primary-foreground hover:bg-primary/90`}>
          {left === 0 ? 'Set it back to five' : running ? 'Pause' : left < 300 ? 'Carry on' : 'Start the clock'}
        </button>
        {left > 0 && left < 300 && <button type="button" onClick={reset} className={`${BUTTON} bg-secondary hover:bg-accent`}>Start over</button>}
      </div>
    </div>
  );
}
