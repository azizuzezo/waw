'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { addDays, differenceInCalendarDays, format, isSameMonth, isToday, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Repeat } from 'lucide-react';
import { toast } from 'sonner';
import { DayLine } from '@/components/calendar/DayLine';
import { EventDialog, type EventMember } from '@/components/calendar/EventDialog';
import { Block } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { HOLIDAYS, occurrencesInRange } from '@/lib/calendar';
import { whenText } from '@/lib/client/dates';
import { textOn } from '@/lib/colors';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useWorkspaceRole } from '@/lib/hooks/useWorkspaceRole';
import { useUIStore } from '@/lib/stores/ui-store';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';
import type { CalendarEvent } from '@/types';
import { useLocaleTag } from '@/lib/i18n/locale-context';
import { currentLocaleTag } from '@/lib/i18n/runtime';

interface DueTask { id: string; title: string; due_date: string; completed_at: string | null }
interface Entry { key: string; day: string; event: CalendarEvent }

const dayKey = (d: Date) => format(d, 'yyyy-MM-dd');
const monthName = (d: Date) => d.toLocaleDateString(currentLocaleTag(), { month: 'long' });
const weekdayLong = (d: Date) => d.toLocaleDateString(currentLocaleTag(), { weekday: 'long' });
const weekdayShort = (d: Date) => d.toLocaleDateString(currentLocaleTag(), { weekday: 'short' });
const weekdayNarrow = (d: Date) => d.toLocaleDateString(currentLocaleTag(), { weekday: 'narrow' });
const dayMonth = (d: Date) => d.toLocaleDateString(currentLocaleTag(), { day: 'numeric', month: 'long' });
const dayNum = (d: Date) => String(d.getDate());
const yearNum = (d: Date) => String(d.getFullYear());
const clock = (d: Date) => d.toLocaleTimeString(currentLocaleTag(), { hour: '2-digit', minute: '2-digit', hour12: false });
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const GOOGLE: Record<string, [boolean, string]> = {
  connected: [true, 'Google Calendar is connected. Press Sync to load your events.'],
  not_configured: [false, 'Google Calendar is not available yet.'],
  denied: [false, 'Google Calendar was not connected.'],
  error: [false, 'Google Calendar could not be connected.'],
};

export default function CalendarPage() {
  useLocaleTag();
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const { canEdit } = useWorkspaceRole();
  const openTask = useUIStore((s) => s.setTaskDetailOpen);
  const workspaceId = currentWorkspace?.id;
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [view, setView] = useState<'day' | 'month' | 'agenda'>('month');
  const [showCancelled, setShowCancelled] = useState(false);
  const [day, setDay] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; });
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
  const goTo = (next: Date) => { setDay(next); setMonth(startOfMonth(next)); };
  const step = (by: 1 | -1) => (view === 'day' ? goTo(addDays(day, by)) : setMonth(startOfMonth(addDays(month, by > 0 ? 32 : -1))));

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const [ev, tk, mb] = await Promise.all([
      db.from('events').select('*, attendees:event_attendees(user_id,status)').eq('workspace_id', workspaceId).limit(1000),
      db.from('tasks').select('id,title,due_date,completed_at').eq('workspace_id', workspaceId).neq('status', 'cancelled').not('due_date', 'is', null).limit(500),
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
  const cancelledCount = (events ?? []).filter((e) => e.cancelled_at).length;
  const shownEvents = useMemo(() => (events ?? []).filter((e) => showCancelled || !e.cancelled_at), [events, showCancelled]);
  const byDay = useMemo(() => {
    const map = new Map<string, Entry[]>();
    const from = new Date(firstTime);
    for (const event of shownEvents) {
      for (const at of occurrencesInRange(event, from, addDays(from, 42))) {
        const day = dayKey(at);
        map.set(day, [...(map.get(day) ?? []), { key: `${event.id}::${day}`, day, event }]);
      }
    }
    map.forEach((list) => list.sort((a, b) => Number(b.event.all_day) - Number(a.event.all_day) || format(new Date(a.event.start_at), 'HH:mm').localeCompare(format(new Date(b.event.start_at), 'HH:mm'))));
    return map;
  }, [shownEvents, firstTime]);

  const drop = async (e: DragEndEvent) => {
    const entry = dragging;
    setDragging(null);
    if (!entry || !e.over || !canEdit) return;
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
        title={view === 'day' ? <span aria-live="polite">{isToday(day) ? 'Today' : weekdayLong(day)}<span className="text-muted-foreground">, {dayMonth(day)}</span></span>
          : <span aria-live="polite">{monthName(month)} <span className="text-muted-foreground">{yearNum(month)}</span></span>}
        actions={
          <>
            <Segmented id="calendar" value={view} onChange={(v) => { setView(v); if (v === 'day' && !isSameMonth(day, month)) setDay(month); }} options={[{ value: 'day', label: 'Day' }, { value: 'month', label: 'Month' }, { value: 'agenda', label: 'List' }]} />
            <div className="flex gap-1">
              <Button variant="secondary" size="icon" aria-label={view === 'day' ? 'Previous day' : 'Previous month'} onClick={() => step(-1)}><ChevronLeft aria-hidden /></Button>
              <Button variant="secondary" onClick={() => goTo(new Date(new Date().setHours(0, 0, 0, 0)))}>Today</Button>
              <Button variant="secondary" size="icon" aria-label={view === 'day' ? 'Next day' : 'Next month'} onClick={() => step(1)}><ChevronRight aria-hidden /></Button>
            </div>
            {canEdit && <Button onClick={() => setDialog({ event: null, day: view === 'day' ? day : null })}><Plus aria-hidden /> New event</Button>}
          </>
        }
      />
      {cancelledCount > 0 && (
        <label className="-mt-3 mb-4 flex w-fit items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" className="h-4 w-4 accent-primary" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} /> Show cancelled, {cancelledCount}
        </label>
      )}
      {(google || (google === null && process.env.NEXT_PUBLIC_GOOGLE_CALENDAR)) && (
        <div className="-mt-3 mb-5 flex flex-wrap gap-2">
          {google === null && <Button asChild variant="outline"><a href={`/api/google/connect?workspace=${currentWorkspace?.slug}`}>Connect Google Calendar</a></Button>}
          {google && (
            <>
              <Button variant="outline" onClick={sync} loading={syncing} title={google.google_email ?? undefined}><RefreshCw aria-hidden /> Sync Google</Button>
              <Button variant="ghost" onClick={disconnect}>Disconnect</Button>
            </>
          )}
        </div>
      )}

      {failed && !events && <p role="alert" className="rounded-3xl bg-muted p-6">The calendar could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>}
      {!events && !failed && <Skeleton className="h-[38rem] rounded-4xl" />}

      {events && view === 'day' && (
        <DayView
          day={day} events={(byDay.get(dayKey(day)) ?? []).map((e) => e.event)} due={tasks.filter((t) => t.due_date === dayKey(day) && !t.completed_at)}
          onOpen={(event) => setDialog({ event, day: null })} onAdd={(at) => setDialog({ event: null, day: at })} onTask={(id) => openTask(true, id)}
        />
      )}
      {events && view === 'month' && (
        <DndContext sensors={sensors} onDragStart={(e) => setDragging(e.active.data.current as Entry)} onDragCancel={() => setDragging(null)} onDragEnd={drop}>
          <div>
            <div className="grid grid-cols-7 gap-1.5 text-[15px] font-semibold" aria-hidden>
              {days.slice(0, 7).map((d) => <div key={+d} className="px-1.5 pb-2 text-center sm:px-3 sm:text-left"><span className="sm:hidden">{weekdayNarrow(d)}</span><span className="hidden sm:inline">{weekdayShort(d)}</span></div>)}
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {days.map((day) => {
                const key = dayKey(day);
                const entries = byDay.get(key) ?? [];
                const due = tasks.filter((t) => t.due_date === key && !t.completed_at);
                return (
                  <Day key={key} id={key} outside={!isSameMonth(day, month)} today={isToday(day)}>
                    {canEdit ? (
                      <button
                        type="button" onClick={() => setDialog({ event: null, day })} aria-label={`Add an event on ${dayMonth(day)}`}
                        className={cn('group/day flex w-full items-center gap-1.5 rounded text-left', FOCUS)}
                      >
                        <span className={cn('px-1 text-lg font-semibold leading-8 tabular-nums tracking-[-0.03em] decoration-2 underline-offset-4 group-hover/day:underline sm:text-xl', HOLIDAYS[key] && !isToday(day) && 'text-destructive')}>{dayNum(day)}</span>
                        {HOLIDAYS[key] && <span className="hidden truncate text-xs text-muted-foreground md:inline">{HOLIDAYS[key]}</span>}
                      </button>
                    ) : (
                      <span className="flex w-full items-center gap-1.5">
                        <span className={cn('px-1 text-lg font-semibold leading-8 tabular-nums tracking-[-0.03em] sm:text-xl', HOLIDAYS[key] && !isToday(day) && 'text-destructive')}>{dayNum(day)}</span>
                        {HOLIDAYS[key] && <span className="hidden truncate text-xs text-muted-foreground md:inline">{HOLIDAYS[key]}</span>}
                      </span>
                    )}
                    {entries.slice(0, 3).map((entry) => <Chip key={entry.key} entry={entry} canEdit={canEdit} onOpen={() => setDialog({ event: entry.event, day: null })} />)}
                    {due.slice(0, 2).map((t) => (
                      <button key={t.id} type="button" onClick={() => openTask(true, t.id)} title={`Task due: ${t.title}`} className={cn('flex min-h-6 w-full items-center gap-1.5 rounded px-1 text-left text-xs text-muted-foreground hover:text-foreground', FOCUS)}>
                        <span className="h-2.5 w-2.5 shrink-0 rounded-[3px] border-[1.5px] border-current" aria-hidden /><span className="truncate">{t.title}</span>
                      </button>
                    ))}
                    {entries.length + due.length > 5 && <button type="button" onClick={() => { setDay(day); setView('day'); }} className={cn('rounded px-1 text-xs font-semibold text-primary hover:underline', FOCUS)}>See all</button>}
                  </Day>
                );
              })}
            </div>
          </div>
          <DragOverlay>{dragging && <div className="rotate-2 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold shadow-2xl" style={{ background: dragging.event.color, color: textOn(dragging.event.color) }}>{dragging.event.title}</div>}</DragOverlay>
        </DndContext>
      )}
      {events && view === 'agenda' && <Agenda month={month} events={shownEvents} tasks={tasks} onEvent={(event) => setDialog({ event, day: null })} onTask={(id) => openTask(true, id)} />}

      <EventDialog open={!!dialog} event={dialog?.event ?? null} day={dialog?.day ?? null} members={members} onClose={() => setDialog(null)} onSaved={load} />
    </div>
  );
}

function DayView({ day, events, due, onOpen, onAdd, onTask }: {
  day: Date; events: CalendarEvent[]; due: DueTask[]; onOpen: (event: CalendarEvent) => void; onAdd: (at: Date) => void; onTask: (id: string) => void;
}) {
  const allDay = events.filter((e) => e.all_day);
  const list = (title: string, items: { id: string; title: string; open: () => void }[]) => items.length > 0 && (
    <Block tone="fog">
      <h3 className="text-lg font-semibold">{title}</h3>
      <ul className="mt-2 divide-y divide-border">
        {items.map((i) => <li key={i.id}><button type="button" onClick={i.open} className={cn('w-full rounded-lg py-3 text-left text-[17px] font-medium hover:underline', FOCUS)}>{i.title}</button></li>)}
      </ul>
    </Block>
  );
  return (
    <div className="space-y-3 sm:space-y-4">
      <Block tone="fog" className="p-3 sm:p-3.5">
        <DayLine
          day={day} rows={6} onAdd={onAdd}
          items={events.filter((e) => !e.all_day).map((e) => {
            // A repeat keeps its hours and takes this day's date.
            const from = new Date(e.start_at);
            const start = new Date(day); start.setHours(from.getHours(), from.getMinutes());
            return { key: e.id, title: e.title, detail: e.location, start: start.toISOString(), end: new Date(+start + (+new Date(e.end_at) - +from)).toISOString(), color: e.color, onOpen: () => onOpen(e) };
          })}
        />
      </Block>
      <div className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(20rem,1fr))] sm:gap-4">
        {list('All day', allDay.map((e) => ({ id: e.id, title: e.title, open: () => onOpen(e) })))}
        {list('Tasks due this day', due.map((t) => ({ id: t.id, title: t.title, open: () => onTask(t.id) })))}
      </div>
    </div>
  );
}

function Day({ id, outside, today, children }: { id: string; outside: boolean; today: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return <div ref={setNodeRef} className={cn('min-h-24 min-w-0 space-y-1 rounded-xl p-1 sm:min-h-32 sm:rounded-2xl sm:p-2', today ? 'tone-sun' : outside ? 'text-muted-foreground opacity-60' : 'tone-fog', isOver && 'ring-2 ring-foreground')}>{children}</div>;
}

function Chip({ entry, canEdit, onOpen }: { entry: Entry; canEdit: boolean; onOpen: () => void }) {
  const { event } = entry;
  // A repeat is one event, so dragging one day of it would move them all.
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: entry.key, data: entry, disabled: !canEdit || event.recurrence !== 'none' });
  return (
    <button
      ref={setNodeRef} {...attributes} {...(canEdit ? listeners : {})} type="button" role="button" onClick={onOpen} title={event.title}
      className={cn('flex min-h-7 w-full items-center gap-1.5 rounded-lg px-2 text-left text-[13px] font-semibold shadow-[inset_0_0_0_1px_rgb(16_33_63/0.25)]', FOCUS, isDragging && 'opacity-40', event.cancelled_at && 'opacity-50 line-through')}
      style={{ background: event.color, color: textOn(event.color) }}
    >
      {!event.all_day && <span className="hidden shrink-0 font-medium tabular-nums xl:inline">{clock(new Date(event.start_at))}</span>}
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
      detail: `${e.all_day ? 'All day' : `${clock(new Date(e.start_at))} to ${clock(new Date(e.end_at))}`}${e.location ? `, ${e.location}` : ''}`, color: e.color,
    }))),
    ...tasks.filter((t) => !t.completed_at && t.due_date >= dayKey(month) && t.due_date <= dayKey(last)).map((t) => ({
      key: t.id, day: t.due_date, sort: '99', title: t.title, open: () => onTask(t.id), repeat: false, detail: 'Task due', color: null as string | null,
    })),
  ].sort((a, b) => a.day.localeCompare(b.day) || a.sort.localeCompare(b.sort));
  const days = [...new Set(rows.map((r) => r.day))];
  if (!rows.length) return <EmptyState title={`Nothing in ${monthName(month)}`} description="Events and tasks with a due date are listed here." />;
  return (
    <div className="grid gap-3 sm:gap-4">
      {days.map((day, i) => (
        <Block key={day} tone={isToday(new Date(`${day}T00:00`)) ? 'sun' : 'fog'} order={Math.min(i, 8)} className="grid gap-x-8 gap-y-2 sm:grid-cols-[13rem_1fr]">
          <h3 className="text-2xl font-semibold tracking-[-0.035em]">{whenText(day, false)}</h3>
          <ul className="divide-y divide-border">
            {rows.filter((r) => r.day === day).map((r) => (
              <li key={r.key}>
                <button type="button" onClick={r.open} className={cn('group flex w-full items-start gap-3.5 rounded-lg py-2.5 text-left', FOCUS)}>
                  <span className={cn('mt-0.5 h-5 w-5 shrink-0 rounded-[7px]', !r.color && 'border-2 border-current')} style={r.color ? { background: r.color } : undefined} aria-hidden />
                  <span className="min-w-0"><span className="block break-words text-[17px] font-semibold leading-snug decoration-2 underline-offset-4 group-hover:underline">{r.title}{r.repeat && <Repeat className="ml-1.5 inline h-3.5 w-3.5" aria-label="Repeats" />}</span><span className="block text-sm text-muted-foreground">{r.detail}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </Block>
      ))}
    </div>
  );
}
