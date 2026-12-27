'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { shiftMonth } from '@/lib/budgets';
import { daysOfMonth, monthShare, targetText, type Habit } from '@/lib/habits';
import { currentLocaleTag } from '@/lib/i18n/runtime';
import { cn } from '@/lib/utils';

const at = (day: string) => new Date(`${day}T00:00:00Z`);
const format = (day: string, options: Intl.DateTimeFormatOptions) => at(day).toLocaleDateString(currentLocaleTag(), { ...options, timeZone: 'UTC' });

/** A month of ticks, one row per habit. Any past day can still be ticked. */
export function MonthRecap({ habits, today, onCheck }: { habits: Habit[]; today: string; onCheck: (habit: Habit, day: string, done: boolean) => void }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const box = useRef<HTMLDivElement>(null);
  const days = daysOfMonth(month);
  const label = format(`${month}-01`, { month: 'long', year: 'numeric' });
  // Ticks are kept in view for a year.
  const oldest = shiftMonth(today.slice(0, 7), -11);

  // On a phone the month is wider than the screen, so today is scrolled into view.
  useEffect(() => {
    const el = box.current;
    const cell = el?.querySelector<HTMLElement>('[data-today]');
    if (el) el.scrollLeft = cell ? cell.offsetLeft - el.clientWidth + 64 : 0;
  }, [month]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="recap" className="text-2xl font-semibold tracking-[-0.035em]" aria-live="polite">{label}</h2>
        <div className="flex gap-1">
          <Button variant="secondary" size="icon" aria-label="Previous month" disabled={month <= oldest} onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft aria-hidden /></Button>
          <Button variant="secondary" size="icon" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight aria-hidden /></Button>
        </div>
      </div>
      <div ref={box} className="kanban-scroll relative mt-4 overflow-x-auto">
        <table className="w-full border-separate border-spacing-x-0.5 border-spacing-y-1 text-center">
          <thead>
            <tr>
              <th scope="col" className="hidden min-w-44 lg:table-cell"><span className="sr-only">Habit</span></th>
              {days.map((d) => (
                <th key={d} scope="col" data-today={d === today || undefined} className="min-w-7 pb-1 text-xs font-medium text-muted-foreground">
                  <span aria-hidden className="block">{format(d, { weekday: 'narrow' })}</span>
                  <span className={cn('mt-0.5 inline-block min-w-6 rounded-full py-0.5 tabular-nums', d === today && 'bg-foreground font-semibold text-background')}>{Number(d.slice(8))}</span>
                </th>
              ))}
              <th scope="col" className="hidden min-w-14 pb-1 text-right text-xs font-medium text-muted-foreground lg:table-cell">Kept</th>
            </tr>
          </thead>
          <tbody>
            {habits.map((h) => {
              const done = new Set(h.checks);
              const share = monthShare(h, month, today);
              return (
                <Fragment key={h.id}>
                {/* On small screens the name has its own line and stays put while the days scroll. */}
                <tr aria-hidden className="lg:hidden">
                  <td colSpan={days.length + 1} className="pt-2 text-left"><span className="sticky left-0 inline-block max-w-[70vw] truncate text-[15px] font-semibold">{h.title}{share !== null && <span className="font-medium text-muted-foreground">, {Math.round(share * 100)}%</span>}</span></td>
                </tr>
                <tr>
                  <th scope="row" className="hidden max-w-44 pr-3 text-left font-normal lg:table-cell">
                    <span className="block truncate text-[15px] font-semibold" title={h.title}>{h.title}</span>
                    <span className="block text-xs text-muted-foreground">{targetText(h.per_week)}</span>
                  </th>
                  {days.map((d) => {
                    const on = done.has(d);
                    return (
                      <td key={d} className="p-0">
                        <button
                          type="button" disabled={d > today} aria-pressed={on} aria-label={`${h.title}, ${format(d, { day: 'numeric', month: 'long' })}`} onClick={() => onCheck(h, d, !on)}
                          className={cn(
                            'mx-auto flex h-7 w-7 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            on ? 'bg-[#5CC7A0] text-[#10213F] hover:bg-[#49B58D]' : 'shadow-[inset_0_0_0_1px_var(--input)] hover:bg-accent', d > today && 'opacity-30', !on && d < h.started_on && 'opacity-50',
                          )}
                        >
                          {on && <Check className="h-3.5 w-3.5" strokeWidth={3.5} aria-hidden />}
                        </button>
                      </td>
                    );
                  })}
                  <td className="hidden text-right text-[15px] font-semibold tabular-nums lg:table-cell">{share === null ? '' : `${Math.round(share * 100)}%`}</td>
                </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
