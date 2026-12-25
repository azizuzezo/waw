'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { ActionCards } from '@/components/assistant/ActionCards';
import { Composer } from '@/components/assistant/Composer';
import { SetupSteps } from '@/components/dashboard/SetupSteps';
import { RichLines } from '@/components/ui/rich-lines';
import { Skeleton } from '@/components/ui/skeleton';
import type { AssistantMessage } from '@/lib/assistant/types';
import { occurrencesInRange } from '@/lib/calendar';
import { api, errorText, timezone, today } from '@/lib/client/api';
import { daysUntil, whenText } from '@/lib/client/dates';
import { createClient } from '@/lib/db/client';
import type { DocumentDate } from '@/lib/documents/types';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useTaskStatuses } from '@/lib/hooks/useTaskStatuses';
import { usePresence } from '@/lib/hooks/usePresence';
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
  papers: { id: string; title: string; category: string; spent_on: string | null; dates: DocumentDate[] }[];
}

const RANK: Record<TaskPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3, no_priority: 4 };
const FOCUS = 'rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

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

  const load = useCallback(async () => {
    if (!workspaceId || !userId) return;
    const soon = new Date(Date.now() + 8 * 864e5).toISOString();
    const [tasks, events, reminders, papers] = await Promise.all([
      db.from('tasks').select('id,title,status,priority,due_date,assignee_id,completed_at,project:projects(name,color)').eq('workspace_id', workspaceId)
        .or(`assignee_id.eq.${userId},assignee_id.is.null`).order('due_date', { ascending: true, nullsFirst: false }).limit(300),
      db.from('events').select('*').eq('workspace_id', workspaceId).lt('start_at', soon).limit(300),
      db.from('reminders').select('id,title,remind_at').eq('workspace_id', workspaceId).eq('status', 'scheduled').lt('remind_at', soon).order('remind_at').limit(20),
      db.from('documents').select('id,title,category,spent_on,dates').eq('workspace_id', workspaceId).eq('status', 'ready').neq('dates', '[]').limit(200),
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

  const { now, next, doneToday } = useMemo(() => {
    const open = (data?.tasks ?? []).filter((t) => !doneKeys.has(t.status) && t.status !== 'cancelled')
      .sort((a, b) => (a.due_date ?? '9').localeCompare(b.due_date ?? '9') || RANK[a.priority] - RANK[b.priority]);
    const day = today();
    return {
      now: open.filter((t) => t.due_date && t.due_date <= day),
      next: open.filter((t) => !t.due_date || t.due_date > day),
      doneToday: (data?.tasks ?? []).filter((t) => t.completed_at && new Date(t.completed_at).toLocaleDateString('en-CA') === day).length,
    };
  }, [data, doneKeys]);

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
      ...data.papers.filter((p) => !(p.category === 'bill' && p.spent_on)).flatMap((p) => p.dates.filter((d) => daysUntil(d.date) >= 0 && daysUntil(d.date) <= 14)
        .map((d, i) => ({ key: `${p.id}${i}`, title: `${d.label}: ${p.title}`, at: `${d.date}T00:00:00`, time: false, href: `/documents?open=${p.id}`, kind: 'Document' }))),
    ].sort((a, b) => +new Date(a.at) - +new Date(b.at)).slice(0, 9);
  }, [data]);

  const date = new Date();
  const total = now.length + doneToday;

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">
          <span className="marker">{date.toLocaleDateString('en-GB', { weekday: 'long' })}</span>, {date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}
        </h1>
        <Briefing workspaceId={workspaceId} />
      </header>

      <Composer onSend={send} busy={busy} placeholder="What needs doing? Type it the way you would say it" />
      {answer && (
        <div className="mt-4" aria-live="polite">
          <RichLines text={answer.content} />
          <ActionCards actions={answer.actions} canUndo />
          <Link href={`${base}/ask`} className={cn('mt-2.5 inline-block text-sm font-semibold text-primary hover:underline', FOCUS)}>Continue in Ask Waw</Link>
        </div>
      )}

      {failed && !data && <p role="alert" className="mt-8 rounded-xl bg-muted p-5 text-sm">Your day could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>}

      <div className="mt-10 grid grid-cols-1 items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <section aria-labelledby="todo">
          <div className="flex items-baseline justify-between gap-4 border-b-2 border-foreground pb-2">
            <h2 id="todo" className="text-lg font-bold">To do today</h2>
            {data && total > 0 && <p className="text-sm text-muted-foreground">{doneToday} of {total} done</p>}
          </div>
          {!data && !failed && <div className="space-y-3 pt-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-11 rounded-lg" />)}</div>}
          {data && now.length === 0 && (
            <p className="py-5 text-[15px] text-muted-foreground">{doneToday > 0 ? 'Everything for today is done.' : 'Nothing is due today.'}{next.length > 0 && ' You could start on something below.'}</p>
          )}
          <TaskList tasks={now} onOpen={(id) => setTaskDetailOpen(true, id)} onComplete={complete} />
          {next.length > 0 && (
            <>
              <h3 className="mt-8 border-b pb-2 text-sm font-semibold text-muted-foreground">Up next</h3>
              <TaskList tasks={next.slice(0, 7)} onOpen={(id) => setTaskDetailOpen(true, id)} onComplete={complete} />
              {next.length > 7 && <Link href={`${base}/tasks`} className={cn('mt-3 inline-block text-sm font-semibold text-primary hover:underline', FOCUS)}>See all {next.length} open tasks</Link>}
            </>
          )}
          <SetupSteps />
        </section>

        <aside className="space-y-9">
          <section aria-labelledby="agenda">
            <h2 id="agenda" className="border-b pb-2 text-base font-bold">Coming up</h2>
            {!data && !failed && <div className="space-y-3 pt-4">{[0, 1].map((i) => <Skeleton key={i} className="h-10 rounded-lg" />)}</div>}
            {data && agenda.length === 0 && <p className="py-4 text-sm text-muted-foreground">No events, reminders or paper deadlines this week.</p>}
            <ul className="divide-y">
              {agenda.map((item) => (
                <li key={item.key}>
                  <Link href={base + item.href} className={cn('group block py-3', FOCUS)}>
                    <span className="block text-[13px] text-muted-foreground">{whenText(item.at, item.time)}</span>
                    <span className="block break-words text-[15px] font-medium leading-snug group-hover:text-primary">{item.title}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">{item.kind}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          {online.length > 0 && (
            <section aria-labelledby="online">
              <h2 id="online" className="border-b pb-2 text-base font-bold">Here now</h2>
              <ul className="pt-2">{online.map((m) => <li key={m.userId} className="flex items-center gap-2.5 py-1.5 text-sm"><span className="h-2 w-2 rounded-full bg-primary" aria-hidden />{m.fullName || 'Teammate'}</li>)}</ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function TaskList({ tasks, onOpen, onComplete }: { tasks: TaskRow[]; onOpen: (id: string) => void; onComplete: (t: TaskRow) => void }) {
  return (
    <ul className="divide-y">
      {tasks.map((task) => {
        const days = task.due_date ? daysUntil(task.due_date) : null;
        return (
          <li key={task.id} className="flex items-start gap-1">
            <button
              type="button" onClick={() => onComplete(task)} aria-label={`Mark "${task.title}" as done`}
              className="group/check -ml-2.5 flex h-12 w-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex h-[22px] w-[22px] items-center justify-center rounded-md border-2 border-input text-transparent transition-colors group-hover/check:border-primary group-hover/check:bg-primary group-hover/check:text-primary-foreground"><Check className="h-3.5 w-3.5" strokeWidth={3.5} aria-hidden /></span>
            </button>
            <button type="button" onClick={() => onOpen(task.id)} className={cn('group flex min-h-12 min-w-0 flex-1 flex-wrap items-baseline gap-x-3 py-3 text-left', FOCUS)}>
              <span className="min-w-0 break-words text-[15px] font-medium group-hover:text-primary">{task.title}</span>
              <span className="ml-auto flex shrink-0 items-baseline gap-3 text-[13px] text-muted-foreground">
                {task.priority === 'urgent' && <span className="font-semibold text-destructive">Urgent</span>}
                {days !== null && days !== 0 && <span className={cn(days < 0 && 'font-semibold text-destructive')}>{days < 0 ? `${-days} ${days === -1 ? 'day' : 'days'} late` : whenText(task.due_date!, false)}</span>}
                <span className="hidden max-w-32 truncate sm:inline">{task.project?.name}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Written once a day and kept in this browser; the button writes a new one. */
function Briefing({ workspaceId }: { workspaceId?: string }) {
  const [text, setText] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const key = `waw-briefing:${workspaceId}`;

  const write = useCallback(async () => {
    setState('loading');
    try {
      const { text: fresh } = await api<{ text: string }>('/api/briefing', { workspaceId, timezone: timezone() });
      localStorage.setItem(key, JSON.stringify({ day: today(), text: fresh }));
      setText(fresh);
      setState('ready');
    } catch {
      setState('failed');
    }
  }, [key, workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as { day: string; text: string } | null;
    if (saved?.day === today()) { setText(saved.text); setState('ready'); } else void write();
  }, [key, workspaceId, write]);

  if (state === 'loading') return <div className="mt-4 max-w-2xl space-y-2" aria-label="Writing your briefing" role="status"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-2/3" /></div>;
  return (
    <div className="mt-3 flex max-w-2xl items-start gap-1">
      <p className="text-base leading-relaxed text-foreground">{state === 'failed' ? 'Your briefing could not be written. Your tasks are below.' : text}</p>
      <button type="button" onClick={write} aria-label="Write a new briefing" title="Write a new briefing" className="-mt-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <RefreshCw className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
