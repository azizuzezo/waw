'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { HabitRow } from '@/components/habits/HabitRow';
import { Block } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { today as localToday } from '@/lib/client/api';
import { habitState } from '@/lib/habits';
import { useHabits } from '@/lib/hooks/useHabits';

/** Habits on the Today page. Without any, one line on how to begin. */
export function HabitsToday({ base }: { base: string }) {
  const { habits, check } = useHabits();
  if (!habits) return null;
  const today = localToday();
  const active = habits.filter((h) => !h.archived_at);
  const done = active.filter((h) => habitState(h, today).settled).length;
  return (
    <Block tone="fog" order={5} aria-labelledby="habits" className="mt-3 p-5 sm:mt-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div>
          <h2 id="habits" className="text-[17px] font-semibold">Habits</h2>
          <p className="text-[13px] text-muted-foreground">{active.length ? done === active.length ? 'All done for today' : `${done} of ${active.length} done for today` : 'Something small you want to keep doing, with a reminder if you like'}</p>
        </div>
        {active.length
          ? <Link href={`${base}/habits`} className="flex items-center gap-1.5 rounded-lg text-sm font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">All habits <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          : <Button asChild size="sm" className="h-10 px-4"><Link href={`${base}/habits?new=1`}>Start one</Link></Button>}
      </div>
      {active.length > 0 && (
        <ul className="mt-2 grid gap-x-10 sm:grid-cols-2 xl:grid-cols-3">
          {active.slice(0, 6).map((h) => <li key={h.id}><HabitRow habit={h} today={today} onCheck={(on) => check(h, today, on)} /></li>)}
        </ul>
      )}
    </Block>
  );
}
