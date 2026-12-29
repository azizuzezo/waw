'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, pointerWithin, TouchSensor, useDraggable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { AlarmClock, ArrowRight, ArrowUpRight, Check, CheckSquare, GripVertical, Play, Plus, ScanText, Search } from 'lucide-react';
import { toast } from 'sonner';
import { DayLine, type LineItem } from '@/components/calendar/DayLine';
import { EventDialog } from '@/components/calendar/EventDialog';
import { AskPanel } from '@/components/dashboard/AskPanel';
import { Briefing } from '@/components/dashboard/Briefing';
import { FocusTimer } from '@/components/dashboard/FocusTimer';
import { SetupSteps } from '@/components/dashboard/SetupSteps';
import { nextDate, PaperStack, type Paper } from '@/components/documents/PaperStack';
import { HabitsToday } from '@/components/habits/HabitsToday';
import { Block, WMark } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { occurrencesInRange } from '@/lib/calendar';
import { api, today } from '@/lib/client/api';
import { daysUntil, money, whenInText, whenText } from '@/lib/client/dates';
import { COLORS } from '@/lib/colors';
import { createClient } from '@/lib/db/client';
import { SPEND_CATEGORIES } from '@/lib/documents/types';
import { useFirstStep } from '@/lib/hooks/useFirstStep';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { usePresence } from '@/lib/hooks/usePresence';
import { useTaskStatuses } from '@/lib/hooks/useTaskStatuses';
import { useWorkspaceRole } from '@/lib/hooks/useWorkspaceRole';
import { useUIStore } from '@/lib/stores/ui-store';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { currentLocaleTag, translateNow } from '@/lib/i18n/runtime';
import { cn } from '@/lib/utils';
import type { CalendarEvent, TaskPriority } from '@/types';
import { useLocaleTag } from '@/lib/i18n/locale-context';

interface TaskRow {
  id: string; task_number: number; title: string; status: string; priority: TaskPriority; due_date: string | null; assignee_id: string | null; completed_at: string | null;
  project: { name: string; color: string } | null;
}
interface Data {
  tasks: TaskRow[];
  events: CalendarEvent[];
  reminders: { id: string; title: string; remind_at: string }[];
  papers: Paper[];
  resolutions: { id: string; title: string; first_step: string | null; check_in_question: string | null }[];
}

const RANK: Record<TaskPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3, no_priority: 4 };
const FOCUS = 'rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export default function TodayPage() {
  useLocaleTag();
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const { canEdit } = useWorkspaceRole();
  const setTaskDetailOpen = useUIStore((s) => s.setTaskDetailOpen);
  const workspaceId = currentWorkspace?.id;
  const userId = currentUser?.id;
  const base = `/${currentWorkspace?.slug}`;
  const { statuses, doneKeys } = useTaskStatuses(workspaceId);
  const online = usePresence('dashboard');
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<'day' | 'week'>('day');
  const [dialog, setDialog] = useState<{ event: CalendarEvent | null; day: Date | null } | null>(null);
  const [dragging, setDragging] = useState<TaskRow | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [focus, setFocus] = useState<TaskRow | null>(null);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 5 } }), useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }), useSensor(KeyboardSensor));

  const load = useCallback(async () => {
    if (!workspaceId || !userId) return;
    const soon = new Date(Date.now() + 8 * 864e5).toISOString();
    const [tasks, events, reminders, papers, resolutions] = await Promise.all([
      db.from('tasks').select('id,task_number,title,status,priority,due_date,assignee_id,completed_at,project:projects(name,color)').eq('workspace_id', workspaceId)
        .or(`assignee_id.eq.${userId},assignee_id.is.null`).order('due_date', { ascending: true, nullsFirst: false }).limit(300),
      db.from('events').select('*').eq('workspace_id', workspaceId).is('cancelled_at', null).lt('start_at', soon).limit(300),
      db.from('reminders').select('id,title,remind_at').eq('workspace_id', workspaceId).eq('status', 'scheduled').is('habit_id', null).lt('remind_at', soon).order('remind_at').limit(20),
      db.from('documents').select('id,title,category,amount,currency,spent_on,spend_category,dates').eq('workspace_id', workspaceId).eq('status', 'ready').is('cancelled_at', null).order('created_at', { ascending: false }).limit(300),
      db.from('resolutions').select('id,title,first_step,check_in_question').eq('workspace_id', workspaceId).eq('user_id', userId).is('archived_at', null).order('created_at', { ascending: false }).limit(1),
    ]);
    const bad = tasks.error || events.error || reminders.error || papers.error || resolutions.error;
    setFailed(!!bad);
    if (!bad) setData({ tasks: tasks.data, events: events.data, reminders: reminders.data, papers: papers.data, resolutions: resolutions.data } as unknown as Data);
  }, [db, workspaceId, userId]);
  useEffect(() => { setData(null); void load(); }, [load]);
  useRealtimeRefresh([
    { table: 'tasks', filter: `workspace_id=eq.${workspaceId}` }, { table: 'events', filter: `workspace_id=eq.${workspaceId}` },
    { table: 'reminders', filter: `user_id=eq.${userId}` }, { table: 'documents', filter: `workspace_id=eq.${workspaceId}` },
  ], load, !!workspaceId);

  const complete = async (task: TaskRow) => {
    if (!canEdit) return;
    const done = statuses.find((s) => s.is_done);
    if (!done) return;
    const put = (patch: Partial<TaskRow>) => setData((d) => d && { ...d, tasks: d.tasks.map((t) => (t.id === task.id ? { ...t, ...patch } : t)) });
    const patch = { status: done.key, completed_at: new Date().toISOString() };
    put(patch);
    const { error } = await db.from('tasks').update(patch).eq('id', task.id);
    if (error) { put({ status: task.status, completed_at: task.completed_at }); toast.error('The task could not be completed.'); return; }
    toast.success(`Done: ${task.title}`, {
      action: {
        label: 'Undo',
        onClick: async () => {
          put({ status: task.status, completed_at: null });
          const undo = await db.from('tasks').update({ status: task.status, completed_at: null }).eq('id', task.id);
          if (undo.error) { toast.error('That could not be undone.'); void load(); }
        },
      },
    });
  };

  const { open, doneToday } = useMemo(() => ({
    open: (data?.tasks ?? []).filter((t) => !doneKeys.has(t.status) && t.status !== 'cancelled')
      .sort((a, b) => (a.due_date ?? '9').localeCompare(b.due_date ?? '9') || RANK[a.priority] - RANK[b.priority]),
    doneToday: (data?.tasks ?? []).filter((t) => t.completed_at && new Date(t.completed_at).toLocaleDateString('en-CA') === today()).length,
  }), [data, doneKeys]);

  // Sarvam Prism picks the task that hurts most if it waits until tomorrow. The pick is kept for the day.
  const [prismPick, setPrismPick] = useState<{ id: string; score: number } | null>(null);
  const openKey = open.slice(0, 8).map((t) => t.id).join(',');
  useEffect(() => {
    if (!workspaceId || !openKey) { setPrismPick(null); return; }
    const key = `waw-first-${today()}-${workspaceId}`;
    try {
      const kept = JSON.parse(localStorage.getItem(key) || 'null');
      if (kept && kept.ids === openKey && kept.pick) { setPrismPick(kept.pick); return; }
    } catch { /* no saved pick */ }
    let alive = true;
    api<{ picks: { id: string; score: number }[] }>('/api/tasks/first', {
      workspaceId, today: today(),
      tasks: open.slice(0, 8).map((t) => ({ id: t.id, title: t.title, due: t.due_date, priority: t.priority })),
    }).then((r) => {
      if (!alive || !r.picks?.length) return;
      setPrismPick(r.picks[0]);
      try { localStorage.setItem(key, JSON.stringify({ ids: openKey, pick: r.picks[0] })); } catch { /* private mode */ }
    }).catch(() => { /* keep the due-date order */ });
    return () => { alive = false; };
  }, [workspaceId, openKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Not now" moves to the next task, and starts over after the last one.
  const first = open.find((t) => t.id === prismPick?.id && !skipped.includes(t.id)) ?? open.find((t) => !skipped.includes(t.id)) ?? open[0];
  const others = open.filter((t) => t.id !== first?.id);
  const dueNow = others.filter((t) => t.due_date && t.due_date <= today());
  const later = others.filter((t) => !t.due_date || t.due_date > today());

  /** What happens in the next seven days, by calendar day. */
  const week = useMemo(() => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(+start + 7 * 864e5 - 1);
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return { date: d, key: d.toLocaleDateString('en-CA'), timed: [] as (LineItem & { event?: CalendarEvent })[], loose: [] as { key: string; title: string; href?: string; task?: string }[] }; });
    const put = (key: string) => days.find((d) => d.key === key);
    for (const e of data?.events ?? []) {
      for (const at of occurrencesInRange(e, start, end)) {
        const day = put(at.toLocaleDateString('en-CA'));
        if (!day) continue;
        const from = new Date(e.start_at);
        const begins = new Date(day.date); begins.setHours(from.getHours(), from.getMinutes());
        if (e.all_day) day.loose.push({ key: e.id, title: e.title, href: '/calendar' });
        else day.timed.push({ key: `${e.id}${day.key}`, title: e.title, detail: e.location, start: begins.toISOString(), end: new Date(+begins + (+new Date(e.end_at) - +from)).toISOString(), color: e.color, event: e, onOpen: () => setDialog({ event: e, day: null }) });
      }
    }
    for (const r of data?.reminders ?? []) {
      put(new Date(r.remind_at).toLocaleDateString('en-CA'))?.timed.push({ key: r.id, title: r.title, detail: 'reminder', start: r.remind_at, end: new Date(+new Date(r.remind_at) + 9e5).toISOString(), color: COLORS.Peach, onOpen: () => {} });
    }
    for (const p of data?.papers ?? []) {
      if (p.category === 'bill' && p.spent_on) continue;
      p.dates.forEach((d, i) => put(d.date)?.loose.push({ key: `${p.id}${i}`, title: `${d.label}: ${p.title}`, href: `/documents?open=${p.id}` }));
    }
    for (const t of open) if (t.due_date) put(t.due_date)?.loose.push({ key: t.id, title: t.title, task: t.id });
    days.forEach((d) => d.timed.sort((x, y) => x.start.localeCompare(y.start)));
    return days;
  }, [data, open]);

  const planned = new Set(week[0].timed.map((i) => i.title));
  const tray = [...(first ? [first] : []), ...dueNow, ...later].filter((t) => !planned.has(t.title)).slice(0, 5);

  /** A task dropped on an hour gets one hour on the calendar. */
  const plan = async (e: DragEndEvent) => {
    const task = dragging;
    setDragging(null);
    const slot = e.over?.data.current as { at: string; label: string } | undefined;
    if (!task || !slot || !workspaceId || !userId || !canEdit) return;
    const { data: row, error } = await db.from('events').insert({
      workspace_id: workspaceId, created_by: userId, title: task.title, description: `Task #${task.task_number}`, color: COLORS.Amber,
      start_at: slot.at, end_at: new Date(+new Date(slot.at) + 36e5).toISOString(), all_day: false, recurrence: 'none',
    }).select('*').single();
    if (error) { toast.error('The task could not be planned.'); return; }
    setData((d) => d && { ...d, events: [...d.events.filter((x) => x.id !== row.id), row as CalendarEvent] });
    toast.success(`Planned for ${slot.label}`, {
      action: { label: 'Undo', onClick: async () => { const undo = await db.from('events').update({ cancelled_at: new Date().toISOString() }).eq('id', row.id); if (undo.error) toast.error('That could not be undone.'); void load(); } },
    });
  };

  const loading = !data && !failed;
  const month = today().slice(0, 7);
  const spent = useMemo(() => {
    const mine = (data?.papers ?? []).filter((p) => p.amount && p.spent_on?.startsWith(month));
    const count = (c: string) => mine.filter((p) => (p.currency ?? 'IDR') === c).length;
    // Currencies are never added together: the page shows the most used one.
    const currency = [...new Set(mine.map((p) => p.currency ?? 'IDR'))].sort((a, b) => count(b) - count(a))[0] ?? 'IDR';
    const rows = mine.filter((p) => (p.currency ?? 'IDR') === currency);
    return { rows, currency, total: rows.reduce((sum, p) => sum + Number(p.amount), 0) };
  }, [data, month]);
  const papers = (data?.papers ?? []).filter((p) => nextDate(p)).sort((a, b) => nextDate(a)!.date.localeCompare(nextDate(b)!.date)).slice(0, 3);
  // The closest one lies in the middle.
  const desk = papers.length === 3 ? [papers[1], papers[0], papers[2]] : papers;
  const deadlines = week.reduce((n, d) => n + d.loose.filter((x) => x.task || x.href?.startsWith('/documents')).length, 0);
  const left = open.filter((t) => t.due_date && t.due_date <= today()).length;
  const monthName = new Date().toLocaleDateString(currentLocaleTag(), { month: 'long' });
  const hour = new Date().getHours();
  const hello = hour < 4 ? 'Still up' : hour < 11 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const count = left === 0 ? (doneToday ? 'Everything for today is done.' : 'Nothing is due today.') : left === 1 ? 'One thing today, then you are free.' : `${NUMBERS[left] ?? left} things today, then you are free.`;

  if (failed && !data) {
    return (
      <Block tone="fog" className="flex min-h-96 flex-col items-start justify-end">
        <h1 className="display text-4xl">Your day could not be loaded.</h1>
        <Button size="lg" className="mt-6" onClick={load}>Try again</Button>
      </Block>
    );
  }
  return (
    <div>
      <header className="mb-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-5 px-1 lg:mb-7 lg:px-0">
        <div className="min-w-0">
          <h1 className="display text-[2.25rem] sm:text-[2.875rem]">{hello}, {(currentUser?.full_name || currentUser?.email || '').split(/[ @]/)[0]}</h1>
          <p className="mt-1 text-base text-muted-foreground">{new Date().toLocaleDateString(currentLocaleTag(), { weekday: 'long', day: 'numeric', month: 'long' })}. {data && count}</p>
        </div>
        <div className="flex w-full items-center justify-between gap-x-4 sm:w-auto sm:gap-x-8 lg:gap-x-9">
          {data && ([[left + doneToday ? `${doneToday} of ${left + doneToday}` : '0', 'done today'], [deadlines, 'deadlines this week'], ...(spent.total ? [[short(spent.total, spent.currency), `spent in ${monthName}`]] : [])] as [string | number, string][]).map(([value, label]) => (
            <p key={label}><span className="display block whitespace-nowrap text-[1.375rem] tabular-nums sm:text-[1.875rem]">{value}</span><span className="block text-xs leading-tight text-muted-foreground sm:text-[13px]">{label}</span></p>
          ))}
          {canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button size="lg" className="max-sm:h-12 max-sm:px-4"><Plus aria-hidden /> Add</Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem asChild><Link href={`${base}/tasks?new=1`}><CheckSquare aria-hidden /> Task</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link href={`${base}/reminders?new=1`}><AlarmClock aria-hidden /> Reminder</Link></DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setDialog({ event: null, day: null })}><Plus aria-hidden /> Event</DropdownMenuItem>
                <DropdownMenuItem asChild><Link href={`${base}/documents`}><ScanText aria-hidden /> Scan a paper</Link></DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </header>

      <Briefing />

      <DndContext id="today" sensors={sensors} collisionDetection={(args) => (args.pointerCoordinates ? pointerWithin(args) : [])} onDragStart={(e) => setDragging(e.active.data.current as TaskRow)} onDragCancel={() => setDragging(null)} onDragEnd={plan}>
        <div className="grid grid-cols-1 gap-3 sm:gap-3.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.85fr)] xl:grid-cols-[24.75rem_minmax(0,1fr)]">
          <Hero
            loading={loading} task={first} workspaceId={workspaceId} doneToday={doneToday}
            prism={first && prismPick?.id === first.id ? prismPick : null}
            onStart={() => first && setFocus(first)} onOpen={() => first && setTaskDetailOpen(true, first.id)}
            onSkip={others.length ? () => setSkipped((s) => (s.length + 1 >= open.length ? [] : [...s, first!.id])) : undefined}
          />
          <Block tone="fog" order={1} aria-labelledby="day" className="flex min-h-[23.5rem] flex-col p-3 sm:p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3 px-2 pb-3 pt-1.5">
              <div>
                <h2 id="day" className="text-[17px] font-semibold">{view === 'day' ? 'Your day' : 'Your week'}</h2>
                <p className="text-[13px] text-muted-foreground">{view === 'day' ? (tray.length ? 'Drag a task onto the line to give it time' : 'Click an hour to add something') : 'Events, reminders, tasks and papers with a date'}</p>
              </div>
              <Segmented id="span" value={view} onChange={setView} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]} />
            </div>
            {view === 'day' ? (
              <>
                {tray.length > 0 && <ul className="kanban-scroll -mx-0.5 mb-2 flex gap-1.5 overflow-x-auto px-0.5 pb-1.5" aria-label="Tasks without a time">{tray.map((t) => <TrayTask key={t.id} task={t} canEdit={canEdit} onOpen={() => setTaskDetailOpen(true, t.id)} />)}</ul>}
                {loading ? <Skeleton className="flex-1 rounded-[1.25rem]" /> : <DayLine className="flex-1" day={week[0].date} items={week[0].timed} rows={3} onAdd={canEdit ? (at) => setDialog({ event: null, day: at }) : undefined} />}
              </>
            ) : (
              <div className="kanban-scroll flex-1 overflow-x-auto rounded-[1.25rem] bg-card p-2">
                <ol className="grid h-full min-w-[46rem] grid-cols-7 gap-1">
                  {week.map((d, i) => (
                    <li key={d.key} className={cn('min-w-0 rounded-xl p-2', i === 0 && 'bg-muted')}>
                      <p className="text-xs text-muted-foreground">{i === 0 ? 'Today' : d.date.toLocaleDateString(currentLocaleTag(), { weekday: 'short' })}</p>
                      <p className="display mb-2 text-2xl tabular-nums">{d.date.getDate()}</p>
                      <ul className="space-y-1">
                        {d.timed.map((e) => <li key={e.key} className="rounded-lg px-2 py-1.5 text-xs leading-tight text-[#10213F]" style={{ background: `color-mix(in oklab, ${e.color} 55%, #fff)` }}><span className="tabular-nums">{new Date(e.start).toLocaleTimeString(currentLocaleTag(), { hour: '2-digit', minute: '2-digit' })}</span><span className="line-clamp-2 font-semibold">{e.title}</span></li>)}
                        {d.loose.slice(0, 4).map((e) => {
                          const look = cn('block w-full rounded-lg px-2 py-1.5 text-left text-xs font-medium leading-tight shadow-[inset_0_0_0_1px_var(--input)] hover:bg-muted', FOCUS);
                          return <li key={e.key}>{e.task ? <button type="button" className={look} onClick={() => setTaskDetailOpen(true, e.task!)}><span className="line-clamp-2">{e.title}</span></button> : <Link className={look} href={base + e.href}><span className="line-clamp-2">{e.title}</span></Link>}</li>;
                        })}
                        {d.loose.length > 4 && <li className="px-2 text-xs text-muted-foreground">{d.loose.length - 4} more</li>}
                      </ul>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </Block>
        </div>
        <DragOverlay dropAnimation={null}>{dragging && <div className="w-fit max-w-64 rotate-2 truncate rounded-2xl bg-[#FFC44D] px-4 py-3 font-semibold text-[#10213F] shadow-2xl">{dragging.title}</div>}</DragOverlay>
      </DndContext>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:mt-3.5 sm:gap-3.5 md:grid-cols-2 xl:grid-cols-[24.75rem_minmax(0,1.35fr)_minmax(0,1fr)]">
        <AskPanel onChanged={load} />

        <Block tone="fog" order={3} aria-labelledby="papers" className="flex h-[21.75rem] flex-col p-5 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="papers" className="text-[17px] font-semibold">Papers with a date</h2>
            {canEdit && <Button asChild size="sm" className="h-10 px-4"><Link href={`${base}/documents`}><ScanText aria-hidden /> Scan</Link></Button>}
          </div>
          {loading ? <Skeleton className="mt-4 flex-1" />
            : desk.length > 0 ? <div className="mt-6"><PaperStack papers={desk} base={base} /></div>
            : <p className="mt-auto max-w-xs text-[1.375rem] font-medium leading-tight tracking-[-0.03em]">Take a photo of a bill or a contract. Waw reads the amount and the dates.</p>}
        </Block>

        <Spent {...spent} loading={loading} month={month} monthName={monthName} href={`${base}/documents?view=spending`} />
      </div>

      <HabitsToday base={base} />

      <ResolutionCard resolution={data?.resolutions?.[0] ?? null} base={base} />

      <SetupSteps />

      {(dueNow.length > 0 || later.length > 0) && (
        <Block tone="fog" aria-labelledby="next" className="mt-3 sm:mt-3.5">
          <div className="flex items-center justify-between gap-4">
            <h2 id="next" className="text-[17px] font-semibold">After that</h2>
            <Link href={`${base}/tasks`} className={cn('flex items-center gap-1.5 text-sm font-semibold hover:underline', FOCUS)}>All tasks <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </div>
          <ul className="mt-2 grid gap-x-10 lg:grid-cols-2">
            {[...dueNow, ...later].slice(0, 8).map((t) => {
              const days = t.due_date ? daysUntil(t.due_date) : null;
              return (
                <li key={t.id} className="flex items-center gap-3 border-b border-border">
                  {canEdit ? (
                    <button type="button" onClick={() => complete(t)} aria-label={`Mark "${t.title}" as done`} className="group/check -mx-2 flex h-13 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-input text-transparent transition-colors group-hover/check:border-foreground group-hover/check:bg-foreground group-hover/check:text-background"><Check className="h-3.5 w-3.5" strokeWidth={3.5} aria-hidden /></span>
                    </button>
                  ) : <span className="h-6 w-6 shrink-0 rounded-full border-2 border-input" aria-hidden />}
                  <button type="button" onClick={() => setTaskDetailOpen(true, t.id)} className={cn('flex min-h-13 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 py-2 text-left', FOCUS)}>
                    <span className="min-w-0 break-words font-medium leading-tight">{t.title}</span>
                    <span className={cn('text-[13px] text-muted-foreground', days !== null && days < 0 && 'font-semibold text-destructive')}>{days === null ? t.project?.name : days < 0 ? lateText(days) : whenText(t.due_date!, false)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {online.length > 0 && <p className="mt-4 text-sm text-muted-foreground">Here now: {online.map((m) => m.fullName || 'a teammate').join(', ')}</p>}
        </Block>
      )}

      <EventDialog open={!!dialog} event={dialog?.event ?? null} day={dialog?.day ?? null} members={[]} onClose={() => setDialog(null)} onSaved={load} />
      <FocusTimer task={focus} workspaceId={workspaceId} onClose={() => setFocus(null)} onDone={() => { const t = focus; setFocus(null); if (t) void complete(t); }} />
    </div>
  );
}

/** The New Year resolution on Today: the first step, or an invitation to make one. */
function ResolutionCard({ resolution, base }: { resolution: Data['resolutions'][number] | null; base: string }) {
  return (
    <Block tone="sun" aria-labelledby="resolution" className="mt-3 flex flex-wrap items-center justify-between gap-4 sm:mt-3.5">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide opacity-75">Resolution</p>
        <h2 id="resolution" className="mt-1 text-2xl font-semibold tracking-[-0.035em]">{resolution ? resolution.title : 'What do you want to change this year?'}</h2>
        <p className="mt-1 max-w-xl text-[15px] leading-snug">{resolution ? (resolution.first_step ?? resolution.check_in_question ?? '') : 'Turn a goal into small habits, a first step for today and a weekly check-in.'}</p>
      </div>
      <Button asChild size="lg"><Link href={`${base}/resolution`}>{resolution ? 'Open resolution' : 'Make a resolution'}</Link></Button>
    </Block>
  );
}

const NUMBERS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const lateText = (days: number) => `${-days} ${days === -1 ? 'day' : 'days'} late`;

/** 526720 as "Rp 527K", for the row of numbers at the top. */
const short = (amount: number, currency: string) => new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol', notation: 'compact', maximumFractionDigits: amount >= 1e6 ? 1 : 0 }).format(amount);

function TrayTask({ task, canEdit, onOpen }: { task: TaskRow; canEdit: boolean; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id, data: task, disabled: !canEdit });
  return (
    <li className="shrink-0">
      <button ref={setNodeRef} {...attributes} {...(canEdit ? listeners : {})} type="button" role="button" onClick={onOpen} className={cn('flex h-9 max-w-56 cursor-grab touch-manipulation select-none items-center gap-1.5 rounded-full bg-secondary pl-2.5 pr-4 text-[13px] font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', isDragging && 'opacity-40')}>
        <GripVertical className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="truncate">{task.title}</span>
      </button>
    </li>
  );
}

/** The one thing to do now, with a first step small enough to begin. */
function Hero({ loading, task, workspaceId, doneToday, prism, onStart, onOpen, onSkip }: {
  loading: boolean; task?: TaskRow; workspaceId?: string; doneToday: number; prism?: { score: number } | null; onStart: () => void; onOpen: () => void; onSkip?: () => void;
}) {
  const step = useFirstStep(task, workspaceId);
  const days = task?.due_date ? daysUntil(task.due_date) : null;
  const facts = [days !== null && (days < 0 ? lateText(days) : translateNow('due {0}').replace('{0}', whenInText(task!.due_date!, false))), task?.project?.name].filter(Boolean).join(', ');
  return (
    <Block tone="blue" order={0} aria-labelledby="first" className="flex min-h-[23.5rem] flex-col p-6 sm:p-6">
      <WMark className="absolute -bottom-20 -right-20 w-[25rem] max-w-none text-[color:var(--shape)]" />
      <div className="relative flex flex-1 flex-col">
        <p className="text-sm font-semibold">{task ? `${translateNow('Start here')}${facts && `: ${facts}`}` : translateNow('Start here')}</p>
        {loading ? <div className="mt-4 space-y-3"><Skeleton className="h-9 w-11/12" /><Skeleton className="h-9 w-2/3" /></div> : (
          <>
            <h2 id="first" key={task?.id} className={cn('rise mt-2.5 break-words font-semibold tracking-[-0.03em]', (task?.title.length ?? 0) > 62 ? 'text-[1.5rem]' : 'text-[1.875rem]', 'leading-[1.18]')}>
              {task ? <button type="button" onClick={onOpen} className={cn('line-clamp-4 text-left underline-offset-4 hover:underline', FOCUS)}>{task.title}</button> : doneToday ? 'All done. The rest of the day is yours.' : 'What have you been putting off?'}
            </h2>
            {!task && <p className="mt-3 leading-snug text-muted-foreground">{doneToday ? `${doneToday} ${doneToday === 1 ? 'thing' : 'things'} finished today.` : 'Tell Waw below in your own words. It becomes a task with a small first step.'}</p>}
            {prism && task && <p className="mt-2 text-[13px] font-semibold text-muted-foreground">{translateNow('Prism picked this: {0}% chance waiting hurts').replace('{0}', String(Math.round(prism.score * 100)))}</p>}
            {task && (
              <div className="mt-auto pt-5">
                <div className="min-h-[4.75rem] rounded-[1.125rem] bg-secondary px-4 py-3" aria-live="polite">
                  <p className="text-[13px] text-muted-foreground">First step, 5 minutes</p>
                  {step ? <p className="line-clamp-2 text-[15px] font-semibold leading-snug">{step.title}</p> : <p className="animate-pulse text-[15px]">Finding one small enough</p>}
                </div>
                <div className="mt-3.5 flex flex-wrap gap-2.5">
                  <Button size="lg" onClick={onStart}><Play aria-hidden /> Start 5 minutes</Button>
                  <Button size="lg" variant="secondary" onClick={onOpen}><Search aria-hidden /> Do the legwork</Button>
                  {onSkip && <Button size="lg" variant="ghost" onClick={onSkip}>Later</Button>}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Block>
  );
}

/** This month's spending: the total, a bar for each day and where it went. */
function Spent({ rows, currency, total, loading, month, monthName, href }: { rows: Paper[]; currency: string; total: number; loading: boolean; month: string; monthName: string; href: string }) {
  const bars = Array.from({ length: Math.max(10, new Date().getDate()) }, (_, i) => {
    const day = `${month}-${String(i + 1).padStart(2, '0')}`;
    return { day, sum: rows.filter((p) => p.spent_on === day).reduce((s, p) => s + Number(p.amount), 0) };
  }).slice(-16);
  const top = Math.max(1, ...bars.map((b) => b.sum));
  const groups = Object.entries(rows.reduce<Record<string, number>>((all, p) => { const k = p.spend_category ?? 'other'; return { ...all, [k]: (all[k] ?? 0) + Number(p.amount) }; }, {})).sort(([, a], [, b]) => b - a).slice(0, 3);
  return (
    <Block tone="fog" order={4} aria-labelledby="spent" className="flex h-[21.75rem] flex-col p-5 sm:p-5 md:max-xl:col-span-2">
      <Link href={href} className={cn('group flex items-center justify-between gap-3', FOCUS)}><h2 id="spent" className="text-[17px] font-semibold">Spent in {monthName}</h2><ArrowUpRight className="h-5 w-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden /></Link>
      {loading ? <Skeleton className="mt-5 h-16" /> : total ? (
        <>
          <p className="display mt-2 truncate text-[2.25rem] tabular-nums lg:text-[1.75rem] xl:text-[2.25rem]">{money(total, currency)}</p>
          <p className="text-[13px] text-muted-foreground">from {rows.length} {rows.length === 1 ? 'paper' : 'papers'} you scanned</p>
          <div aria-hidden className="mt-auto flex h-28 items-end gap-1.5">
            {bars.map((b, i) => <span key={b.day} title={money(b.sum, currency)} className={cn('grow-up flex-1 rounded-full', b.day === today() ? 'bg-[#1673E6]' : b.sum === top ? 'bg-[#8FE0C2]' : 'bg-[color:var(--shape)]')} style={{ height: `${Math.max(6, (b.sum / top) * 100)}%`, '--i': i } as React.CSSProperties} />)}
          </div>
          <p className="mt-4 flex justify-between gap-3 text-[13px] text-muted-foreground">
            {groups.map(([k, sum]) => <span key={k} className="min-w-0 truncate"><b className="font-semibold text-foreground">{SPEND_CATEGORIES[k as keyof typeof SPEND_CATEGORIES]?.split(' ')[0] ?? 'Other'}</b> {Math.round((sum / total) * 100)}%</span>)}
          </p>
        </>
      ) : <p className="mt-auto max-w-xs text-[1.375rem] font-medium leading-tight tracking-[-0.03em]">Scan your receipts as you go. They add up here.</p>}
    </Block>
  );
}
