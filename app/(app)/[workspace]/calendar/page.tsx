'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { addDays, differenceInCalendarDays, format, isSameMonth, isToday, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Repeat } from 'lucide-react';
import { toast } from 'sonner';
import { EventDialog, type EventMember } from '@/components/calendar/EventDialog';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { HOLIDAYS, occurrencesInRange } from '@/lib/calendar';
import { whenText } from '@/lib/client/dates';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useUIStore } from '@/lib/stores/ui-store';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';
import type { CalendarEvent } from '@/types';

interface DueTask { id: string; title: string; due_date: string; completed_at: string | null }
interface Entry { key: string; day: string; event: CalendarEvent }

const dayKey = (d: Date) => format(d, 'yyyy-MM-dd');
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const GOOGLE: Record<string, [boolean, string]> = {
  connected: [true, 'Google Calendar is connected. Press Sync to load your events.'],
  not_configured: [false, 'Google Calendar is not available yet.'],
  denied: [false, 'Google Calendar was not connected.'],
  error: [false, 'Google Calendar could not be connected.'],
};

export default function CalendarPage() {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const openTask = useUIStore((s) => s.setTaskDetailOpen);
  const workspaceId = currentWorkspace?.id;
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [view, setView] = useState<'month' | 'agenda'>('month');
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [tasks, setTasks] = useState<DueTask[]>([]);
  const [members, setMembers] = useState<EventMember[]>([]);
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState<{ event: CalendarEvent | null; day: Date | null } | null>(null);
  const [dragging, setDragging] = useState<Entry | null>(null);
  const [google, setGoogle] = useState<{ google_email: string | null } | null | undefined>();
  const [syncing, setSyncing] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  // Month cells are too small to read on a phone.
  useEffect(() => { if (window.innerWidth < 640) setView('agenda'); }, []);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const [ev, tk, mb] = await Promise.all([
      db.from('events').select('*, attendees:event_attendees(user_id,status)').eq('workspace_id', workspaceId).limit(1000),
      db.from('tasks').select('id,title,due_date,completed_at').eq('workspace_id', workspaceId).not('due_date', 'is', null).limit(500),
      db.from('workspace_members').select('user_id, profile:profiles(full_name,email)').eq('workspace_id', workspaceId).limit(100),
    ]);
    setFailed(!!ev.error);
    if (ev.data) setEvents(ev.data as unknown as CalendarEvent[]);
    if (tk.data) setTasks(tk.data as unknown as DueTask[]);
    if (mb.data) setMembers(mb.data as unknown as EventMember[]);
  }, [db, workspaceId]);
  useEffect(() => { void load(); }, [load]);
  useRealtimeRefresh([
    { table: 'events', filter: `workspace_id=eq.${workspaceId}` }, { table: 'event_attendees', filter: `workspace_id=eq.${workspaceId}` },
    { table: 'tasks', filter: `workspace_id=eq.${workspaceId}` },
  ], load, !!workspaceId);

  useEffect(() => {
    if (!workspaceId || !currentUser) return;
    db.from('google_calendar_connections').select('google_email').eq('user_id', currentUser.id).eq('workspace_id', workspaceId).maybeSingle()
      .then(({ data }) => setGoogle(data as { google_email: string | null } | null));
  }, [db, workspaceId, currentUser]);
  useEffect(() => {
    const result = GOOGLE[new URLSearchParams(window.location.search).get('google') ?? ''];
    if (!result) return;
    (result[0] ? toast.success : toast.error)(result[1]);
    window.history.replaceState({}, '', window.location.pathname);
  }, []);

  const sync = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/google/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ workspace_id: workspaceId }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error === 'reconnect_required' ? 'Google asked you to connect again.' : 'Google Calendar could not be synced.');
      toast.success(`Synced: ${body.pulled} in, ${body.pushed} out`);
      void load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Google Calendar could not be synced.');
    } finally {
      setSyncing(false);
    }
  };
  const disconnect = async () => {
    const { error } = await db.from('google_calendar_connections').delete().eq('user_id', currentUser!.id).eq('workspace_id', workspaceId!);
    if (error) toast.error('Google Calendar could not be disconnected.');
    else setGoogle(null);
  };

  const first = startOfWeek(month, { weekStartsOn: 1 });
  const weeks = Math.ceil((differenceInCalendarDays(addDays(startOfMonth(addDays(month, 32)), -1), first) + 1) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i));
  const firstTime = first.getTime();
  const byDay = useMemo(() => {
    const map = new Map<string, Entry[]>();
    const from = new Date(firstTime);
    for (const event of events ?? []) {
      for (const at of occurrencesInRange(event, from, addDays(from, 42))) {
        const day = dayKey(at);
        map.set(day, [...(map.get(day) ?? []), { key: `${event.id}::${day}`, day, event }]);
      }
    }
    map.forEach((list) => list.sort((a, b) => Number(b.event.all_day) - Number(a.event.all_day) || format(new Date(a.event.start_at), 'HH:mm').localeCompare(format(new Date(b.event.start_at), 'HH:mm'))));
    return map;
  }, [events, firstTime]);

  const drop = async (e: DragEndEvent) => {
    const entry = dragging;
    setDragging(null);
    if (!entry || !e.over) return;
    const shift = differenceInCalendarDays(new Date(`${e.over.id}T00:00`), new Date(`${entry.day}T00:00`));
    if (!shift) return;
    const move = (iso: string) => addDays(new Date(iso), shift).toISOString();
    const patch = { start_at: move(entry.event.start_at), end_at: move(entry.event.end_at) };
    setEvents((prev) => prev?.map((x) => (x.id === entry.event.id ? { ...x, ...patch } : x)) ?? null);
    const { error } = await db.from('events').update(patch).eq('id', entry.event.id);
    if (error) { toast.error('The event could not be moved.'); void load(); }
  };

  return (
    <div>
      <PageHeader
        title="Calendar"
        actions={
          <>
            {google === null && process.env.NEXT_PUBLIC_GOOGLE_CALENDAR && <Button asChild variant="outline"><a href={`/api/google/connect?workspace=${currentWorkspace?.slug}`}>Connect Google Calendar</a></Button>}
            {google && (
              <>
                <Button variant="outline" onClick={sync} loading={syncing} title={google.google_email ?? undefined}><RefreshCw aria-hidden /> Sync Google</Button>
                <Button variant="ghost" onClick={disconnect}>Disconnect</Button>
              </>
            )}
            <Button onClick={() => setDialog({ event: null, day: null })}><Plus aria-hidden /> New event</Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="Previous month" className="-ml-2.5" onClick={() => setMonth(startOfMonth(addDays(month, -1)))}><ChevronLeft aria-hidden /></Button>
        <h2 className="min-w-40 text-center text-lg font-bold" aria-live="polite">{format(month, 'MMMM yyyy')}</h2>
        <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => setMonth(startOfMonth(addDays(month, 32)))}><ChevronRight aria-hidden /></Button>
        <Button variant="ghost" size="sm" onClick={() => setMonth(startOfMonth(new Date()))}>This month</Button>
        <Segmented id="calendar" className="ml-auto" value={view} onChange={setView} options={[{ value: 'month', label: 'Month' }, { value: 'agenda', label: 'List' }]} />
      </div>

      {failed && !events && <p role="alert" className="rounded-xl bg-muted p-5 text-sm">The calendar could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>}
      {!events && !failed && <Skeleton className="h-[34rem] rounded-2xl" />}

      {events && view === 'month' && (
        <DndContext sensors={sensors} onDragStart={(e) => setDragging(e.active.data.current as Entry)} onDragCancel={() => setDragging(null)} onDragEnd={drop}>
          <div className="overflow-hidden rounded-2xl border">
            <div className="grid grid-cols-7 border-b bg-muted text-[13px] font-semibold text-muted-foreground" aria-hidden>
              {days.slice(0, 7).map((d) => <div key={+d} className="px-1.5 py-2 text-center sm:px-2.5 sm:text-left"><span className="sm:hidden">{format(d, 'EEEEE')}</span><span className="hidden sm:inline">{format(d, 'EEE')}</span></div>)}
            </div>
            <div className="grid grid-cols-7">
              {days.map((day, i) => {
                const key = dayKey(day);
                const entries = byDay.get(key) ?? [];
                const due = tasks.filter((t) => t.due_date === key && !t.completed_at);
                return (
                  <Day key={key} id={key} muted={!isSameMonth(day, month)} className={cn(i % 7 !== 6 && 'border-r', i < days.length - 7 && 'border-b')}>
                    <button
                      type="button" onClick={() => setDialog({ event: null, day })} aria-label={`Add an event on ${format(day, 'd MMMM')}`}
                      className={cn('group/day flex w-full items-center gap-1.5 rounded text-left', FOCUS)}
                    >
                      <span className={cn('flex h-7 min-w-7 items-center justify-center rounded-md text-[13px] font-semibold tabular-nums group-hover/day:bg-accent', isToday(day) && 'bg-mark text-mark-foreground group-hover/day:bg-mark', HOLIDAYS[key] && !isToday(day) && 'text-destructive')}>{format(day, 'd')}</span>
                      {HOLIDAYS[key] && <span className="hidden truncate text-xs text-muted-foreground md:inline">{HOLIDAYS[key]}</span>}
                    </button>
                    {entries.slice(0, 3).map((entry) => <Chip key={entry.key} entry={entry} onOpen={() => setDialog({ event: entry.event, day: null })} />)}
                    {due.slice(0, 2).map((t) => (
                      <button key={t.id} type="button" onClick={() => openTask(true, t.id)} title={`Task due: ${t.title}`} className={cn('flex min-h-6 w-full items-center gap-1.5 rounded px-1 text-left text-xs text-muted-foreground hover:text-foreground', FOCUS)}>
                        <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] border-[1.5px] border-current" aria-hidden /><span className="truncate">{t.title}</span>
                      </button>
                    ))}
                    {entries.length + due.length > 5 && <button type="button" onClick={() => setView('agenda')} className={cn('rounded px-1 text-xs font-semibold text-primary hover:underline', FOCUS)}>More</button>}
                  </Day>
                );
              })}
            </div>
          </div>
          <DragOverlay>{dragging && <div className="rounded-md px-2 py-1 text-xs font-semibold text-white" style={{ background: dragging.event.color }}>{dragging.event.title}</div>}</DragOverlay>
        </DndContext>
      )}
      {events && view === 'agenda' && <Agenda month={month} events={events} tasks={tasks} onEvent={(event) => setDialog({ event, day: null })} onTask={(id) => openTask(true, id)} />}

      <EventDialog open={!!dialog} event={dialog?.event ?? null} day={dialog?.day ?? null} members={members} onClose={() => setDialog(null)} onSaved={load} />
    </div>
  );
}

function Day({ id, muted, className, children }: { id: string; muted: boolean; className?: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return <div ref={setNodeRef} className={cn('min-h-24 min-w-0 space-y-0.5 p-1 sm:min-h-28 sm:p-1.5', muted && 'bg-muted/60 text-muted-foreground', isOver && 'bg-accent', className)}>{children}</div>;
}

function Chip({ entry, onOpen }: { entry: Entry; onOpen: () => void }) {
  const { event } = entry;
  // A repeat is one event, so dragging one day of it would move them all.
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: entry.key, data: entry, disabled: event.recurrence !== 'none' });
  return (
    <button
      ref={setNodeRef} {...attributes} {...listeners} type="button" role="button" onClick={onOpen} title={event.title}
      className={cn('flex min-h-6 w-full items-center gap-1 rounded-md px-1.5 text-left text-xs font-semibold text-foreground', FOCUS, isDragging && 'opacity-40')}
      style={{ background: `color-mix(in srgb, ${event.color} 18%, var(--card))` }}
    >
      {!event.all_day && <span className="hidden shrink-0 font-medium tabular-nums text-muted-foreground lg:inline">{format(new Date(event.start_at), 'HH:mm')}</span>}
      <span className="truncate">{event.title}</span>
    </button>
  );
}

function Agenda({ month, events, tasks, onEvent, onTask }: {
  month: Date; events: CalendarEvent[]; tasks: DueTask[]; onEvent: (e: CalendarEvent) => void; onTask: (id: string) => void;
}) {
  const last = new Date(addDays(startOfMonth(addDays(month, 32)), 0).getTime() - 1);
  const rows = [
    ...events.flatMap((e) => occurrencesInRange(e, month, last).map((at) => ({
      key: `${e.id}${+at}`, day: dayKey(at), sort: e.all_day ? '' : format(new Date(e.start_at), 'HH:mm'), title: e.title, open: () => onEvent(e), repeat: e.recurrence !== 'none',
      detail: `${e.all_day ? 'All day' : `${format(new Date(e.start_at), 'HH:mm')} to ${format(new Date(e.end_at), 'HH:mm')}`}${e.location ? `, ${e.location}` : ''}`, color: e.color,
    }))),
    ...tasks.filter((t) => !t.completed_at && t.due_date >= dayKey(month) && t.due_date <= dayKey(last)).map((t) => ({
      key: t.id, day: t.due_date, sort: '99', title: t.title, open: () => onTask(t.id), repeat: false, detail: 'Task due', color: null as string | null,
    })),
  ].sort((a, b) => a.day.localeCompare(b.day) || a.sort.localeCompare(b.sort));
  const days = [...new Set(rows.map((r) => r.day))];
  if (!rows.length) return <EmptyState title={`Nothing in ${format(month, 'MMMM')}`} description="Events and tasks with a due date are listed here." />;
  return (
    <div className="max-w-3xl divide-y border-y">
      {days.map((day) => (
        <section key={day} className="grid gap-x-6 py-4 sm:grid-cols-[9rem_1fr]">
          <h3 className="pt-1 text-sm font-semibold">{isToday(new Date(`${day}T00:00`)) ? <span className="marker">Today</span> : whenText(day, false)}</h3>
          <ul>
            {rows.filter((r) => r.day === day).map((r) => (
              <li key={r.key}>
                <button type="button" onClick={r.open} className={cn('group flex w-full items-start gap-3 rounded-lg py-1.5 text-left', FOCUS)}>
                  <span className={cn('mt-1.5 h-3 w-3 shrink-0 rounded-[4px]', !r.color && 'border-2 border-muted-foreground')} style={r.color ? { background: r.color } : undefined} aria-hidden />
                  <span className="min-w-0"><span className="block break-words text-[15px] font-medium group-hover:text-primary">{r.title}{r.repeat && <Repeat className="ml-1.5 inline h-3.5 w-3.5 text-muted-foreground" aria-label="Repeats" />}</span><span className="block text-[13px] text-muted-foreground">{r.detail}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
