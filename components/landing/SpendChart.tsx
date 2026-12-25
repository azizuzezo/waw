'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

const SPENT: [day: number, what: string, amount: number][] = [
  [2, 'Groceries', 84500], [3, 'Parking', 12000], [5, 'Pharmacy', 96000], [6, 'Coffee', 18000], [8, 'Phone credit', 52000],
  [10, 'Groceries', 186500], [11, 'Bus', 14000], [13, 'Lunch', 64000], [15, 'Stationery', 27500], [17, 'Fuel', 110000],
  [18, 'Snacks', 31000], [20, 'Haircut', 60000], [22, 'Copies', 19000], [24, 'Gifts', 281000],
];
const TOTAL = SPENT.reduce((sum, [, , amount]) => sum + amount, 0);
const MOST = Math.max(...SPENT.map(([, , amount]) => amount));
const rupiah = (n: number) => `Rp ${String(n).replace(/\B(?=(\d{3})+$)/g, '.')}`;

/** Point at a bar, tap it, or use the arrow keys to see that receipt. */
export function SpendChart({ compact = false }: { compact?: boolean }) {
  const [picked, setPicked] = useState(SPENT.length - 1);
  const [day, what, amount] = SPENT[picked];

  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * SPENT.length);
    setPicked(Math.min(SPENT.length - 1, Math.max(0, i)));
  };

  return (
    <div className="flex h-full flex-col">
      <p className="font-semibold">Spent in December</p>
      <p className={cn('display mt-1 tabular-nums', compact ? 'text-3xl' : 'text-4xl sm:text-5xl')}>{rupiah(TOTAL)}</p>
      <div onPointerMove={point} onPointerDown={point} className={cn('relative mt-auto cursor-pointer rounded-xl has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-4 has-focus-visible:ring-offset-background', compact ? 'pt-5' : 'pt-9')}>
        <input
          type="range" min={0} max={SPENT.length - 1} value={picked} onChange={(e) => setPicked(Number(e.target.value))}
          aria-label="Receipt" aria-valuetext={`${day} December, ${what}, ${rupiah(amount)}`}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        />
        <div aria-hidden className={cn('flex items-end', compact ? 'h-28 gap-1' : 'h-44 gap-1.5 sm:gap-2.5')}>
          {SPENT.map(([d, , value], i) => <span key={d} data-on={i === picked || undefined} className="landing-bar min-h-2 flex-1 rounded-full" style={{ height: `${(value / MOST) * 100}%` }} />)}
        </div>
      </div>
      <p aria-hidden className={cn('mt-4 flex justify-between gap-3 tabular-nums', compact && 'text-sm')}>
        <span className="truncate"><span className="font-semibold">{what}</span> <span className="text-muted-foreground">{day} Dec</span></span>
        <span className="whitespace-nowrap font-semibold">{rupiah(amount)}</span>
      </p>
    </div>
  );
}
