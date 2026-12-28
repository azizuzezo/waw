'use client';

import { useCallback, useEffect, useState } from 'react';
import { Archive, Play, Plus, RotateCcw, Target } from 'lucide-react';
import { toast } from 'sonner';
import { ListenButton } from '@/components/common/ListenButton';
import { FocusTimer } from '@/components/dashboard/FocusTimer';
import { HabitRow } from '@/components/habits/HabitRow';
import { Block } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorText, timezone, today as localToday } from '@/lib/client/api';
import { whenText } from '@/lib/client/dates';
import { useHabits } from '@/lib/hooks/useHabits';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useLocaleTag } from '@/lib/i18n/locale-context';
import { translateNow } from '@/lib/i18n/runtime';
import type { Resolution } from '@/lib/resolutions-types';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';

const EXAMPLES = ['Read more books', 'Save money', 'Get fit', 'Stop procrastinating on my thesis'];
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const FIELD = 'h-12 w-full rounded-2xl border border-input bg-background px-4 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** 4 January 2026 is a Sunday, so adding the weekday number gives its name in any language. */
const dayName = (day: number, tag: string) => new Date(2026, 0, 4 + day).toLocaleDateString(tag, { weekday: 'long' });

export default function ResolutionPage() {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const userId = useWorkspaceStore((s) => s.currentUser?.id);
  const tag = useLocaleTag();
  const { habits, check } = useHabits();
  const [resolutions, setResolutions] = useState<Resolution[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [title, setTitle] = useState('');
  const [why, setWhy] = useState('');
  const [day, setDay] = useState(1);
  const [time, setTime] = useState('09:00');
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState<{ id: string; title: string; step?: { title: string; detail: string | null } } | null>(null);
  const today = localToday();

  const load = useCallback(() => {
    if (!workspaceId) return;
    api<{ resolutions: Resolution[] }>(`/api/resolutions?${new URLSearchParams({ workspaceId, timezone: timezone() })}`)
      .then((r) => { setResolutions(r.resolutions); setFailed(false); }, () => setFailed(true));
  }, [workspaceId]);
  useEffect(load, [load]);
  useRealtimeRefresh([
    { table: 'resolutions', filter: `user_id=eq.${userId}` },
    { table: 'habits', filter: `user_id=eq.${userId}` },
    { table: 'habit_checks', filter: `user_id=eq.${userId}` },
  ], load, !!userId);

  const active = resolutions?.find((r) => !r.archived_at) ?? null;
  const stopped = resolutions?.filter((r) => r.archived_at) ?? [];

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      await api('/api/resolutions', { workspaceId, timezone: timezone(), title: title.trim(), why: why.trim() || null, checkInDay: day, checkInTime: time }, 'POST');
      toast.success('Your plan is ready.');
      setTitle(''); setWhy('');
      load();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const archive = async (resolution: Resolution, archived: boolean) => {
    try {
      await api('/api/resolutions', { workspaceId, id: resolution.id, archived }, 'PATCH');
      toast.success(archived ? 'Resolution archived. Its history is kept.' : 'Resolution is back.');
      load();
    } catch (error) {
      toast.error(errorText(error));
    }
  };

  const mine = active ? (habits ?? active.habits).filter((h) => h.resolution_id === active.id && !h.archived_at) : [];

  return (
    <div className="pb-3">
      <PageHeader
        title="Resolution"
        description="A goal for the year, turned into small habits, a first step for today and a weekly check-in."
        actions={active ? <Button variant="secondary" size="lg" onClick={() => archive(active, true)}><Archive aria-hidden /> Archive</Button> : undefined}
      />

      {failed && !resolutions && (
        <p role="alert" className="rounded-3xl bg-muted p-6">Your resolutions could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>
      )}
      {!resolutions && !failed && <div className="space-y-4"><Skeleton className="h-72 rounded-4xl" /><Skeleton className="h-56 rounded-4xl" /></div>}

      {resolutions && !active && (
        <Block tone="blue" order={0} className="mb-4">
          <div className="relative max-w-2xl">
            <p className="text-sm font-semibold">{translateNow('New Year resolution')}</p>
            <h2 className="display mt-2 text-3xl sm:text-4xl">{translateNow('What do you want to change this year?')}</h2>
            <p className="mt-3 max-w-xl text-[17px] leading-snug">{translateNow('Say it in your own words. Waw turns it into small habits, a first step you can do today, and a weekly check-in.')}</p>
            <form onSubmit={create} className="mt-6 space-y-3">
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">{translateNow('Your resolution')}</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required placeholder={translateNow('Read more books')} className={FIELD} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">{translateNow('Why does it matter? (optional)')}</span>
                <input value={why} onChange={(e) => setWhy(e.target.value)} maxLength={300} placeholder={translateNow('I want to remember what I read')} className={FIELD} />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold">{translateNow('Weekly check-in day')}</span>
                  <select value={day} onChange={(e) => setDay(Number(e.target.value))} className={FIELD}>
                    {[0, 1, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{dayName(d, tag)}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold">{translateNow('Check-in time')}</span>
                  <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required className={FIELD} />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button type="submit" size="lg" loading={busy} disabled={!title.trim()}><Target aria-hidden /> {translateNow('Make my plan')}</Button>
                {EXAMPLES.map((example) => (
                  <button key={example} type="button" onClick={() => setTitle(example)} className={cn('h-10 rounded-full bg-white/15 px-4 text-sm font-semibold hover:bg-white/25', FOCUS)}>{translateNow(example)}</button>
                ))}
              </div>
            </form>
          </div>
        </Block>
      )}

      {active && (
        <div className="space-y-4">
          <Block tone="blue" order={0}>
            <div className="relative">
              <p className="text-sm font-semibold">{translateNow('Your resolution')}</p>
              <h2 className="display mt-1.5 text-3xl sm:text-4xl">{active.title}</h2>
              {active.intro && <p className="mt-3 max-w-2xl text-[17px] leading-snug">{active.intro}</p>}
              {active.first_step && (
                <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl bg-white/15 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{translateNow('First step, 5 minutes')}</p>
                    <p className="mt-1 text-[17px] font-semibold leading-snug">{active.first_step}</p>
                  </div>
                  <Button size="lg" onClick={() => setFocus({ id: active.id, title: active.first_step!, step: { title: active.first_step!, detail: null } })}><Play aria-hidden /> {translateNow('Start 5 minutes')}</Button>
                </div>
              )}
            </div>
          </Block>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.35fr_1fr]">
            <Block tone="fog" order={1} aria-labelledby="resolution-habits">
              <h2 id="resolution-habits" className="text-2xl font-semibold tracking-[-0.035em]">{translateNow('Habits that get you there')}</h2>
              {mine.length === 0 ? (
                <p className="mt-2 text-[15px] text-muted-foreground">{translateNow('No habits yet.')}</p>
              ) : (
                <ul className="mt-2 divide-y divide-border">
                  {mine.map((h) => (
                    <li key={h.id}>
                      <HabitRow habit={h} today={today} onCheck={(done) => check(h, today, done)}>
                        {h.small && <span className="hidden max-w-56 truncate text-sm text-muted-foreground md:block">{h.small}</span>}
                      </HabitRow>
                    </li>
                  ))}
                </ul>
              )}
            </Block>

            <Block tone="sun" order={2} aria-labelledby="resolution-checkin">
              <h2 id="resolution-checkin" className="text-2xl font-semibold tracking-[-0.035em]">{translateNow('Weekly check-in')}</h2>
              <p className="mt-2 text-[15px] leading-snug">
                {translateNow('Every {0} at {1}').replace('{0}', dayName(active.check_in_day, tag)).replace('{1}', active.check_in_time)}
                {active.check_in_at && <> · {translateNow('next {0}').replace('{0}', whenText(active.check_in_at))}</>}
              </p>
              {active.check_in_question && <p className="mt-4 text-[17px] font-semibold leading-snug">{active.check_in_question}</p>}
              {active.check_in_question && <div className="mt-4"><ListenButton text={active.check_in_question} /></div>}
              <p className="mt-4 text-sm text-muted-foreground">{translateNow('Waw sends it on WhatsApp or by email, and you can tell Waw how the week went.')}</p>
            </Block>
          </div>
        </div>
      )}

      {stopped.length > 0 && (
        <details className="group/stopped mt-6">
          <summary className="-ml-2 flex h-11 w-fit list-none items-center gap-1.5 rounded-xl px-2 text-lg font-semibold tracking-[-0.02em] hover:bg-accent [&::-webkit-details-marker]:hidden">
            <Plus className="h-5 w-5 transition-transform group-open/stopped:rotate-45" aria-hidden /> {translateNow('Archived')}, {stopped.length}
          </summary>
          <ul className="mt-2 divide-y divide-border">
            {stopped.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 py-1.5">
                <span className="min-w-0 truncate font-medium">{r.title}</span>
                <Button size="sm" variant="ghost" className="h-11" onClick={() => archive(r, false)}><RotateCcw aria-hidden /> {translateNow('Take up again')}</Button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <FocusTimer task={focus} workspaceId={workspaceId} onClose={() => setFocus(null)} onDone={() => { setFocus(null); toast.success('Five minutes done.'); }} />
    </div>
  );
}
