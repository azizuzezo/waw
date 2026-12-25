'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlarmClock, ChevronRight, Pencil, Play, Plus, RotateCcw } from 'lucide-react';
import { FocusTimer } from '@/components/dashboard/FocusTimer';
import { HabitDialog } from '@/components/habits/HabitDialog';
import { HabitRow } from '@/components/habits/HabitRow';
import { MonthRecap } from '@/components/habits/MonthRecap';
import { Block } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { today as localToday } from '@/lib/client/api';
import { habitState, type Habit } from '@/lib/habits';
import { useHabits } from '@/lib/hooks/useHabits';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

export default function HabitsPage() {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const { habits, failed, load, check, archive } = useHabits();
  const asked = useSearchParams().get('new') === '1';
  const [draft, setDraft] = useState<Habit | 'new' | null>(asked ? 'new' : null);
  const [focus, setFocus] = useState<Habit | null>(null);
  const today = localToday();

  const active = habits?.filter((h) => !h.archived_at) ?? [];
  const stopped = habits?.filter((h) => h.archived_at) ?? [];
  const slipped = active.map((h) => ({ h, state: habitState(h, today) })).filter((x) => x.state.slipped).sort((a, b) => a.state.gap - b.state.gap)[0];

  return (
    <div className="pb-3">
      <PageHeader title="Habits" description="Small things you want to keep doing." actions={<Button size="lg" onClick={() => setDraft('new')}><Plus aria-hidden /> New habit</Button>} />
      {failed && !habits && <p role="alert" className="rounded-3xl bg-muted p-6">Your habits could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>}
      {!habits && !failed && <div className="space-y-4"><Skeleton className="h-56 rounded-4xl" /><Skeleton className="h-72 rounded-4xl" /></div>}
      {habits && active.length === 0 && (
        <EmptyState title="Start with one small habit." description={'Pick something that fits a bad day too, or tell Waw "I want to read every evening, remind me at 8".'} action={<Button onClick={() => setDraft('new')}>Start a habit</Button>} />
      )}
      {active.length > 0 && (
        <div className="space-y-3 sm:space-y-4">
          <div className="grid grid-cols-1 items-start gap-3 sm:gap-4 lg:grid-cols-[1.35fr_1fr]">
            <Block tone="fog" order={0} aria-labelledby="habits-today" className={slipped ? '' : 'lg:col-span-2'}>
              <h2 id="habits-today" className="text-2xl font-semibold tracking-[-0.035em]">Today</h2>
              <ul className="mt-2 divide-y divide-border">
                {active.map((h) => (
                  <li key={h.id}>
                    <HabitRow habit={h} today={today} onCheck={(done) => check(h, today, done)}>
                      {h.reminder_time && <span className="hidden items-center gap-1.5 text-sm tabular-nums text-muted-foreground sm:flex"><AlarmClock className="h-4 w-4" aria-label="Reminder at" />{h.reminder_time}</span>}
                      <Button size="icon" variant="ghost" aria-label={`Edit ${h.title}`} onClick={() => setDraft(h)}><Pencil aria-hidden /></Button>
                      <Button size="sm" variant="ghost" className="h-11" aria-label={`Stop ${h.title}`} onClick={() => archive(h, true)}>Stop</Button>
                    </HabitRow>
                  </li>
                ))}
              </ul>
            </Block>
            {slipped && (
              <Block tone="sun" order={1} aria-labelledby="again" className="flex min-h-72 flex-col">
                <h2 id="again" className="font-semibold">{slipped.h.title}, {slipped.state.gap} days ago</h2>
                <p className="display mt-4 text-4xl sm:text-5xl">Five minutes counts.</p>
                <p className="mt-3 max-w-sm text-[17px] leading-snug">{slipped.h.small ?? 'Do a small part of it and tick today. You do not have to catch up.'}</p>
                <div className="mt-auto pt-6"><Button size="lg" onClick={() => setFocus(slipped.h)}><Play aria-hidden /> Start again</Button></div>
              </Block>
            )}
          </div>
          <Block tone="fog" order={2} aria-labelledby="recap"><MonthRecap habits={active} today={today} onCheck={check} /></Block>
        </div>
      )}
      {stopped.length > 0 && (
        <details className="group/stopped mt-6">
          <summary className="-ml-2 flex h-11 w-fit list-none items-center gap-1.5 rounded-xl px-2 text-lg font-semibold tracking-[-0.02em] hover:bg-accent [&::-webkit-details-marker]:hidden">
            <ChevronRight className="h-5 w-5 transition-transform group-open/stopped:rotate-90" aria-hidden /> Stopped, {stopped.length}
          </summary>
          <ul className="mt-2 divide-y divide-border">
            {stopped.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-4 py-1.5">
                <span className="min-w-0 truncate font-medium">{h.title}</span>
                <Button size="sm" variant="ghost" className="h-11" aria-label={`Take up ${h.title} again`} onClick={() => archive(h, false)}><RotateCcw aria-hidden /> Take up again</Button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <HabitDialog draft={draft} onClose={() => setDraft(null)} onSaved={load} />
      <FocusTimer
        task={focus && { id: focus.id, title: focus.title, step: focus.small ? { title: focus.small, detail: null } : undefined }} workspaceId={workspaceId}
        onClose={() => setFocus(null)} onDone={() => { if (focus) void check(focus, today, true); setFocus(null); }}
      />
    </div>
  );
}
