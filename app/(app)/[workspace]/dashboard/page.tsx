'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlarmClock, ArrowRight, Check, Play, ReceiptText, ScanText } from 'lucide-react';
import { toast } from 'sonner';
import { ActionCards } from '@/components/assistant/ActionCards';
import { Composer } from '@/components/assistant/Composer';
import { FocusTimer } from '@/components/dashboard/FocusTimer';
import { SetupSteps } from '@/components/dashboard/SetupSteps';
import { nextDate, PaperStack, type Paper } from '@/components/documents/PaperStack';
import { ReminderDialog, type ReminderDraft } from '@/components/reminders/ReminderDialog';
import { Block, WMark } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { RichLines } from '@/components/ui/rich-lines';
import { Skeleton } from '@/components/ui/skeleton';
import type { AssistantMessage } from '@/lib/assistant/types';
import { occurrencesInRange } from '@/lib/calendar';
import { api, errorText, timezone, today } from '@/lib/client/api';
import { daysUntil, money, whenInText, whenText } from '@/lib/client/dates';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { usePresence } from '@/lib/hooks/usePresence';
import { useTaskStatuses } from '@/lib/hooks/useTaskStatuses';
import { useUIStore } from '@/lib/stores/ui-store';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';
import type { CalendarEvent, TaskPriority } from '@/types';

interface TaskRow {
  id: string; title: string; status: string; priority: TaskPriority; due_date: string | null; assignee_id: string | null; completed_at: string | null;
  project: { name: string; color: string } | null;
}
interface Data {
  tasks: TaskRow[];
  events: CalendarEvent[];
  reminders: { id: string; title: string; remind_at: string }[];
  papers: Paper[];
}

const RANK: Record<TaskPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3, no_priority: 4 };
const SAY = ['Remind me about the bill tomorrow at 9', 'What is due before Friday?', 'Plan my weekend'];
const FOCUS = 'rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export default function TodayPage() {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const setTaskDetailOpen = useUIStore((s) => s.setTaskDetailOpen);
  const workspaceId = currentWorkspace?.id;
  const userId = currentUser?.id;
  const base = `/${currentWorkspace?.slug}`;
  const { statuses, doneKeys } = useTaskStatuses(workspaceId);
  const online = usePresence('dashboard');
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<AssistantMessage | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [focus, setFocus] = useState<TaskRow | null>(null);
  const [draft, setDraft] = useState<ReminderDraft | null>(null);

  const load = useCallback(async () => {
    if (!workspaceId || !userId) return;
    const soon = new Date(Date.now() + 8 * 864e5).toISOString();
    const [tasks, events, reminders, papers] = await Promise.all([
      db.from('tasks').select('id,title,status,priority,due_date,assignee_id,completed_at,project:projects(name,color)').eq('workspace_id', workspaceId)
        .or(`assignee_id.eq.${userId},assignee_id.is.null`).order('due_date', { ascending: true, nullsFirst: false }).limit(300),
      db.from('events').select('*').eq('workspace_id', workspaceId).lt('start_at', soon).limit(300),
      db.from('reminders').select('id,title,remind_at').eq('workspace_id', workspaceId).eq('status', 'scheduled').lt('remind_at', soon).order('remind_at').limit(20),
      db.from('documents').select('id,title,category,amount,currency,spent_on,dates').eq('workspace_id', workspaceId).eq('status', 'ready').order('created_at', { ascending: false }).limit(300),
    ]);
    const bad = tasks.error || events.error || reminders.error || papers.error;
    setFailed(!!bad);
    if (!bad) setData({ tasks: tasks.data, events: events.data, reminders: reminders.data, papers: papers.data } as unknown as Data);
  }, [db, workspaceId, userId]);
  useEffect(() => { setData(null); void load(); }, [load]);
  useRealtimeRefresh([
    { table: 'tasks', filter: `workspace_id=eq.${workspaceId}` }, { table: 'events', filter: `workspace_id=eq.${workspaceId}` },
    { table: 'reminders', filter: `user_id=eq.${userId}` }, { table: 'documents', filter: `workspace_id=eq.${workspaceId}` },
  ], load, !!workspaceId);

  const send = async (text: string) => {
    setBusy(true);
    setAnswer(null);
    try {
      setAnswer(await api<AssistantMessage>('/api/assistant', { workspaceId, text, timezone: timezone() }));
      void load();
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const complete = async (task: TaskRow) => {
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

  // "Not now" moves to the next task, and starts over after the last one.
  const first = open.find((t) => !skipped.includes(t.id)) ?? open[0];
  const others = open.filter((t) => t.id !== first?.id);
  const dueNow = others.filter((t) => t.due_date && t.due_date <= today());
  const later = others.filter((t) => !t.due_date || t.due_date > today());

  const agenda = useMemo(() => {
    if (!data) return [];
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 7 * 864e5 - 1);
    return [
      ...data.events.flatMap((e) => occurrencesInRange(e, start, end).map((d) => {
        const at = new Date(e.start_at);
        const when = new Date(d.getFullYear(), d.getMonth(), d.getDate(), at.getHours(), at.getMinutes());
        return { key: `${e.id}${+d}`, title: e.title, at: when.toISOString(), time: !e.all_day, href: '/calendar', kind: e.location || 'Event' };
      })),
      ...data.reminders.map((r) => ({ key: r.id, title: r.title, at: r.remind_at, time: true, href: '/reminders', kind: 'Reminder' })),
    ].sort((a, b) => +new Date(a.at) - +new Date(b.at));
  }, [data]);
  const isToday = (iso: string) => new Date(iso).toLocaleDateString('en-CA') === today();
  const agendaToday = agenda.filter((a) => isToday(a.at) && (!a.time || +new Date(a.at) > Date.now() - 30 * 60_000));
  const agendaLater = agenda.filter((a) => !isToday(a.at)).slice(0, 6);

  /** The closest date that is written on a paper, or on a task. */
  const deadline = useMemo(() => {
    const papers = (data?.papers ?? []).flatMap((p) => { const d = nextDate(p); return d ? [{ title: p.title, label: d.label, date: d.date, paper: p as Paper | null }] : []; });
    const tasks = open.filter((t) => t.due_date && t.due_date > today() && t.id !== first?.id).map((t) => ({ title: t.title, label: 'Task due', date: t.due_date!, paper: null as Paper | null }));
    return [...papers, ...tasks].sort((a, b) => a.date.localeCompare(b.date))[0];
  }, [data, open, first?.id]);

  const loading = !data && !failed;
  const papers = (data?.papers ?? []).filter((p) => p.category !== 'receipt').slice(0, 3);

  if (failed && !data) {
    return (
      <Block tone="fog" className="flex min-h-96 flex-col items-start justify-end">
        <h1 className="display text-4xl">Your day could not be loaded.</h1>
        <Button size="lg" className="mt-6" onClick={load}>Try again</Button>
      </Block>
    );
  }
  return (
    <div className="space-y-3 pb-3 sm:space-y-4">
      <h1 className="sr-only">Today</h1>
      <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr] xl:grid-cols-[2.7fr_1fr_1.05fr]">
        <Hero
          loading={loading} task={first} skipped={skipped.length > 0} workspaceId={workspaceId} doneToday={doneToday}
          onStart={() => first && setFocus(first)} onOpen={() => first && setTaskDetailOpen(true, first.id)}
          onSkip={others.length ? () => setSkipped((s) => (s.length + 1 >= open.length ? [] : [...s, first!.id])) : undefined}
        />

        <Block tone="sun" order={1} aria-labelledby="rest" className="flex flex-col lg:min-h-[27rem]">
          <h2 id="rest" className="text-base font-semibold tracking-normal">Rest of today</h2>
          {loading && <div className="mt-5 space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>}
          <ul className="mt-2">
            {agendaToday.slice(0, 5).map((a) => (
              <li key={a.key} className="border-b-2 border-border">
                <Link href={base + a.href} className={cn('block py-3', FOCUS)}>
                  <span className="block text-sm font-medium tabular-nums text-muted-foreground">{a.time ? new Date(a.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : 'All day'}</span>
                  <span className="line-clamp-2 break-words text-lg font-bold leading-tight tracking-[-0.02em]">{a.title}</span>
                </Link>
              </li>
            ))}
            {dueNow.slice(0, Math.max(1, 5 - agendaToday.length)).map((t) => (
              <li key={t.id} className="flex items-start gap-1 border-b-2 border-border">
                <button type="button" onClick={() => setTaskDetailOpen(true, t.id)} className={cn('min-w-0 flex-1 py-3 text-left', FOCUS)}>
                  <span className="block text-sm font-medium text-muted-foreground">{lateText(t.due_date!) ?? 'Any time'}</span>
                  <span className="line-clamp-2 break-words text-lg font-bold leading-tight tracking-[-0.02em]">{t.title}</span>
                </button>
                <CheckButton title={t.title} onClick={() => complete(t)} />
              </li>
            ))}
          </ul>
          {data && !agendaToday.length && !dueNow.length && (
            <p className="mt-auto pt-10 text-2xl font-bold leading-tight tracking-[-0.03em]">{first?.due_date && first.due_date <= today() ? 'After that one, you are free.' : doneToday ? 'Nothing left for today.' : 'Nothing is planned.'}</p>
          )}
          {dueNow.length > Math.max(1, 5 - agendaToday.length) && <Link href={`${base}/tasks`} className={cn('mt-auto w-fit pt-4 font-semibold underline underline-offset-4', FOCUS)}>All {dueNow.length} for today</Link>}
        </Block>

        <Block tone="coral" order={2} aria-labelledby="deadline" className="flex min-h-80 flex-col lg:min-h-[27rem]">
          <h2 id="deadline" className="line-clamp-2 pr-1 text-base font-semibold tracking-normal">{deadline ? (deadline.paper ? deadline.paper.title : 'Next deadline') : 'Next deadline'}</h2>
          {loading && <Skeleton className="mt-6 h-40" />}
          {data && !deadline && (
            <>
              <p className="display mt-6 text-5xl">None that Waw knows of.</p>
              <p className="mt-4 text-[17px] leading-snug">Scan a bill or a contract and its date is counted down here.</p>
            </>
          )}
          {deadline && <DaysLeft date={deadline.date} />}
          {deadline && (
            <div className="mt-auto flex items-end justify-between gap-3 pt-6">
              <div className="min-w-0">
                <p className="line-clamp-2 break-words text-lg font-bold leading-tight tracking-[-0.02em]">{deadline.paper ? (deadline.paper.amount ? money(Number(deadline.paper.amount), deadline.paper.currency) : deadline.label) : deadline.title}</p>
                {deadline.paper?.amount ? <p className="text-[15px] leading-tight">{deadline.label}</p> : null}
                <p className="text-[15px] leading-tight">{whenText(deadline.date, false)}</p>
              </div>
              <button
                type="button" aria-label={`Set a reminder for ${deadline.title}`} title="Remind me"
                onClick={() => setDraft({ title: deadline.paper ? `${deadline.title}: ${deadline.label}`.slice(0, 200) : deadline.title, documentId: deadline.paper?.id })}
                className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-[#FF7A59]"
              ><AlarmClock className="h-[22px] w-[22px]" aria-hidden /></button>
            </div>
          )}
        </Block>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr] xl:grid-cols-[1.65fr_1.35fr_1.25fr]">
        <Block tone="ink" order={3} aria-labelledby="tell" className="flex min-h-80 flex-col md:col-span-2 lg:col-span-1">
          <h2 id="tell" className="text-base font-semibold tracking-normal">Tell Waw</h2>
          <div className="flex flex-1 flex-col justify-center py-5" aria-live={answer ? 'polite' : undefined}>
            {answer ? (
              <div className="max-h-72 overflow-y-auto">
                <RichLines text={answer.content} />
                <ActionCards actions={answer.actions} canUndo />
                <Link href={`${base}/ask`} className={cn('mt-3 inline-block text-sm font-semibold text-primary hover:underline', FOCUS)}>Continue in Ask</Link>
              </div>
            ) : (
              <ul className="space-y-1.5">
                {SAY.map((text, i) => (
                  <li key={text}><button type="button" disabled={busy} onClick={() => send(text)} className={cn('text-left text-xl font-semibold leading-tight tracking-[-0.03em] transition-colors hover:text-white sm:text-2xl', FOCUS, ['text-white/50', 'text-white/70', 'text-white'][i], busy && 'animate-pulse')}>&quot;{text}&quot;</button></li>
                ))}
              </ul>
            )}
          </div>
          <Composer onSend={send} busy={busy} placeholder="What needs doing?" />
        </Block>

        <Spent papers={data?.papers} href={`${base}/documents?view=spending`} />

        <Block tone="fog" order={5} aria-labelledby="papers" className="flex min-h-80 flex-col pb-0 sm:pb-0">
          <div className="flex items-center justify-between gap-3">
            <h2 id="papers" className="text-base font-semibold tracking-normal">Papers</h2>
            <Button asChild className="bg-foreground text-background hover:bg-foreground/85"><Link href={`${base}/documents`}><ScanText aria-hidden /> Scan</Link></Button>
          </div>
          {papers.length > 0 ? <div className="-mb-5 mt-auto pt-4"><PaperStack papers={papers} base={base} /></div>
            : data && <p className="mt-auto pb-7 text-2xl font-bold leading-tight tracking-[-0.03em]">Take a photo of a bill. Waw reads the amount and the date.</p>}
        </Block>
      </div>

      <SetupSteps />

      {(later.length > 0 || agendaLater.length > 0 || online.length > 0) && (
        <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-[1.65fr_1fr]">
          <Block tone="fog" aria-labelledby="next">
            <div className="flex items-center justify-between gap-4">
              <h2 id="next" className="text-2xl font-extrabold tracking-[-0.035em]">Up next</h2>
              <Link href={`${base}/tasks`} className={cn('flex items-center gap-1.5 font-semibold hover:underline', FOCUS)}>All tasks <ArrowRight className="h-4 w-4" aria-hidden /></Link>
            </div>
            {later.length === 0 ? <p className="mt-4 text-muted-foreground">No other open tasks.</p> : (
              <ul className="mt-3 divide-y-2 divide-border">
                {later.slice(0, 7).map((t) => (
                  <li key={t.id} className="flex items-center gap-3">
                    <CheckButton title={t.title} onClick={() => complete(t)} />
                    <button type="button" onClick={() => setTaskDetailOpen(true, t.id)} className={cn('flex min-h-14 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 py-2.5 text-left', FOCUS)}>
                      <span className="min-w-0 break-words text-[17px] font-semibold leading-tight">{t.title}</span>
                      <span className="text-sm text-muted-foreground">{t.due_date ? whenText(t.due_date, false) : t.project?.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Block>
          <Block tone="fog" aria-labelledby="week">
            <h2 id="week" className="text-2xl font-extrabold tracking-[-0.035em]">This week</h2>
            {agendaLater.length === 0 && <p className="mt-4 text-muted-foreground">No events or reminders in the next seven days.</p>}
            <ul className="mt-3 divide-y-2 divide-border">
              {agendaLater.map((a) => (
                <li key={a.key}><Link href={base + a.href} className={cn('block py-3', FOCUS)}><span className="block text-sm text-muted-foreground">{whenText(a.at, a.time)}</span><span className="block break-words text-[17px] font-semibold leading-tight">{a.title}</span></Link></li>
              ))}
            </ul>
            {online.length > 0 && <p className="mt-5 text-sm text-muted-foreground">Here now: {online.map((m) => m.fullName || 'a teammate').join(', ')}</p>}
          </Block>
        </div>
      )}

      <FocusTimer task={focus} workspaceId={workspaceId} onClose={() => setFocus(null)} onDone={() => { const t = focus; setFocus(null); if (t) void complete(t); }} />
      <ReminderDialog draft={draft} onClose={() => setDraft(null)} onSaved={load} />
    </div>
  );
}

const lateText = (due: string) => {
  const days = -daysUntil(due);
  return days > 0 ? `${days} ${days === 1 ? 'day' : 'days'} late` : null;
};

function CheckButton({ title, onClick }: { title: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`Mark "${title}" as done`} className="group/check -mx-1.5 flex h-14 w-11 shrink-0 items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="flex h-7 w-7 items-center justify-center rounded-[9px] border-2 border-input text-transparent transition-colors group-hover/check:border-foreground group-hover/check:bg-foreground group-hover/check:text-background"><Check className="h-4 w-4" strokeWidth={3.5} aria-hidden /></span>
    </button>
  );
}

function DaysLeft({ date }: { date: string }) {
  const days = daysUntil(date);
  if (days <= 1) return <p className="display mt-6 text-[4.5rem] lg:text-[3.5rem] xl:text-[4.5rem]">{days === 0 ? 'Today' : '1 day'}</p>;
  return (
    <p className="mt-4">
      <span className={cn('display -ml-1.5 block leading-[0.86] tracking-[-0.07em]', days < 10 ? 'text-[12rem]' : days < 100 ? 'text-[9.5rem] lg:text-[7.5rem] xl:text-[9.5rem]' : 'text-[7rem] lg:text-[5.5rem] xl:text-[7rem]')}>{days}</span>
      <span className="mt-4 block text-[1.625rem] font-bold leading-none tracking-[-0.03em]">days left</span>
    </p>
  );
}

/** The one thing to do now. */
function Hero({ loading, task, skipped, workspaceId, doneToday, onStart, onOpen, onSkip }: {
  loading: boolean; task?: TaskRow; skipped: boolean; workspaceId?: string; doneToday: number; onStart: () => void; onOpen: () => void; onSkip?: () => void;
}) {
  const briefing = useBriefing(workspaceId, task?.id, !loading);
  const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
  const days = task?.due_date ? daysUntil(task.due_date) : null;
  const facts = task && [
    days !== null && (days < 0 ? `${-days} ${days === -1 ? 'day' : 'days'} late` : `Due ${whenInText(task.due_date!, false)}`),
    task.project?.name,
  ].filter(Boolean).join(', ');
  const size = (task?.title.length ?? 0) > 60 ? 'text-[2.25rem] sm:text-5xl' : (task?.title.length ?? 0) > 34 ? 'text-[2.6rem] sm:text-[3.5rem]' : 'text-[3rem] sm:text-[4.4rem]';

  return (
    <Block tone="blue" order={0} aria-labelledby="first" className="flex min-h-[26rem] flex-col md:col-span-2 lg:col-span-1 lg:min-h-[27rem]">
      <WMark className="absolute -bottom-32 -right-16 w-[40rem] max-w-none text-[color:var(--shape)]" />
      <div className="relative flex justify-between gap-4 font-semibold"><span>{task ? 'Do this first' : 'Today'}</span><span className="text-right text-muted-foreground">{date}</span></div>
      <div className="relative mt-6 flex flex-1 flex-col">
        {loading ? <div className="space-y-4"><Skeleton className="h-16 w-11/12" /><Skeleton className="h-16 w-2/3" /></div> : (
          <>
            <h2 id="first" key={task?.id} className={cn('display rise max-w-[17em] break-words leading-[0.98]', size)}>
              {task ? <button type="button" onClick={onOpen} className={cn('text-left decoration-4 underline-offset-8 hover:underline', FOCUS)}>{task.title}</button> : doneToday ? 'All done. Go outside.' : 'What have you been putting off?'}
            </h2>
            {facts && <p className="mt-4 text-lg font-semibold">{facts}</p>}
            <p className="mt-2 max-w-xl text-lg leading-snug text-muted-foreground" aria-live="polite">
              {task ? (!skipped && briefing) || 'Give it five minutes. Waw finds the first small step, you decide if you go on.' : doneToday ? `${doneToday} ${doneToday === 1 ? 'thing' : 'things'} finished today.` : 'Write it below in your own words. Waw turns it into a task and picks a good first step.'}
            </p>
            {task && (
              <div className="mt-auto flex flex-wrap gap-3 pt-8">
                <Button size="xl" onClick={onStart}><Play className="fill-current" aria-hidden /> Start, 5 minutes</Button>
                {onSkip && <Button size="xl" variant="secondary" onClick={onSkip}>Not now</Button>}
              </div>
            )}
          </>
        )}
      </div>
    </Block>
  );
}

/** Written once a day and kept in this browser. It talks about the task that was first when it was written. */
function useBriefing(workspaceId: string | undefined, taskId: string | undefined, ready: boolean) {
  const [saved, setSaved] = useState<{ day: string; text: string; first?: string } | null>(null);
  useEffect(() => {
    if (!workspaceId || !ready || !taskId) return;
    const key = `waw-briefing:${workspaceId}`;
    const old = JSON.parse(localStorage.getItem(key) ?? 'null') as typeof saved;
    if (old?.day === today()) { setSaved(old); return; }
    let stale = false;
    api<{ text: string }>('/api/briefing', { workspaceId, timezone: timezone() }).then(({ text }) => {
      const fresh = { day: today(), text, first: taskId };
      localStorage.setItem(key, JSON.stringify(fresh));
      if (!stale) setSaved(fresh);
    }, () => {});
    return () => { stale = true; };
    // One request per day: the task on screen may change without asking again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId, ready, !taskId]);
  return saved && saved.first === taskId ? saved.text : null;
}

/** This month's spending, one bar for each day. */
function Spent({ papers, href }: { papers?: Paper[]; href: string }) {
  const month = today().slice(0, 7);
  const mine = (papers ?? []).filter((p) => p.amount && p.spent_on?.startsWith(month));
  const totals = mine.reduce<Record<string, number>>((all, p) => ({ ...all, [p.currency ?? 'IDR']: (all[p.currency ?? 'IDR'] ?? 0) + Number(p.amount) }), {});
  // Currencies are never added together: the block shows the most used one.
  const count = (c: string) => mine.filter((p) => (p.currency ?? 'IDR') === c).length;
  const [currency, total] = Object.entries(totals).sort(([a], [b]) => count(b) - count(a))[0] ?? [];
  const bars = Array.from({ length: Math.max(10, new Date().getDate()) }, (_, i) => {
    const day = `${month}-${String(i + 1).padStart(2, '0')}`;
    return { day, sum: mine.filter((p) => p.spent_on === day && (p.currency ?? 'IDR') === currency).reduce((s, p) => s + Number(p.amount), 0) };
  });
  const top = Math.max(1, ...bars.map((b) => b.sum));
  const text = total ? money(total, currency) : '';
  return (
    <Block tone="mint" order={4} aria-labelledby="spent" className="flex min-h-80 flex-col pb-0 sm:pb-0">
      <Link href={href} className={cn('flex items-center justify-between gap-3', FOCUS)}><h2 id="spent" className="text-base font-semibold tracking-normal">Spent this month</h2><ReceiptText className="h-5 w-5" aria-hidden /></Link>
      {total ? (
        <>
          <p className={cn('display mt-5 tabular-nums', text.length > 12 ? 'text-4xl lg:text-3xl xl:text-4xl' : 'text-5xl lg:text-[2.1rem] xl:text-5xl')}>{text}</p>
          <p className="mt-2 font-semibold">from {count(currency!)} {count(currency!) === 1 ? 'paper' : 'papers'}</p>
          <div aria-hidden className="mt-auto flex h-32 items-end gap-1.5 pt-6">
            {bars.map((b, i) => <span key={b.day} className={cn('grow-up flex-1 rounded-t-lg', b.day === today() ? 'bg-foreground' : 'bg-[color:var(--shape)]', !b.sum && 'opacity-45')} style={{ height: `${Math.max(5, (b.sum / top) * 100)}%`, '--i': i } as React.CSSProperties} />)}
          </div>
        </>
      ) : papers ? <p className="mt-auto pb-7 text-2xl font-bold leading-tight tracking-[-0.03em]">Scan today&apos;s receipts. They add up here.</p> : <Skeleton className="mt-6 h-16" />}
    </Block>
  );
}
