'use client';

import { useEffect, useRef, useState } from 'react';
import { format, isToday } from 'date-fns';
import { Block } from '@/components/ui/block';
import { textOn } from '@/lib/colors';
import { cn } from '@/lib/utils';
import type { CalendarEvent } from '@/types';

export interface DayEntry { key: string; event: CalendarEvent }
interface Placed extends DayEntry { from: number; to: number; row: number }

const MIN_HOUR = 76; // px. Wide screens stretch the hours to show the whole day.
const ROW = 76;
const ROOM = 1.9; // hours
const hourOf = (iso: string) => { const d = new Date(iso); return d.getHours() + d.getMinutes() / 60; };

/** One day from left to right. Events that overlap go onto rows below each other. */
export function DayLine({ day, entries, due, onOpen, onAdd, onTask }: {
  day: Date; entries: DayEntry[]; due: { id: string; title: string }[];
  onOpen: (event: CalendarEvent) => void; onAdd: (at: Date) => void; onTask: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);

  const timed = entries.filter((e) => !e.event.all_day);
  const allDay = entries.filter((e) => e.event.all_day);
  const rows: number[] = [];
  const placed: Placed[] = timed.map((e) => {
    const starts = hourOf(e.event.start_at);
    const length = (+new Date(e.event.end_at) - +new Date(e.event.start_at)) / 36e5;
    // Short events still need room for their name, also just before midnight.
    const from = Math.min(starts, 24 - ROOM);
    const to = Math.min(24, Math.max(starts + length, from + ROOM));
    let row = rows.findIndex((end) => end <= from);
    if (row < 0) row = rows.length;
    rows[row] = to;
    return { ...e, from, to, row };
  });
  const first = Math.floor(Math.min(7, ...placed.map((p) => p.from)));
  const last = Math.ceil(Math.max(21, ...placed.map((p) => p.to)));
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const height = Math.max(4, rows.length) * ROW + 56;
  const nowAt = now.getHours() + now.getMinutes() / 60;
  const showNow = isToday(day) && nowAt >= first && nowAt <= last;
  const start = showNow ? nowAt - 1.5 : (placed[0]?.from ?? 8) - 0.5;

  const x = (hour: number) => `${((hour - first) / (last - first)) * 100}%`;

  // Open on the part of the day that matters.
  useEffect(() => { const el = box.current; if (el) el.scrollTo({ left: Math.max(0, ((start - first) / (last - first)) * el.scrollWidth) }); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [+day, first]);

  return (
    <div className="space-y-3 sm:space-y-4">
      <Block tone="fog" className="p-0 sm:p-0">
        <div ref={box} className="kanban-scroll overflow-x-auto px-5 pb-3 pt-5 sm:px-7">
          <div className="relative" style={{ minWidth: (last - first) * MIN_HOUR, height }}>
            {hours.map((h) => (
              <div key={h} className="absolute inset-y-0" style={{ left: x(h), width: h < last ? `${100 / (last - first)}%` : 0 }}>
                <span className={cn('text-sm font-semibold tabular-nums text-muted-foreground', (h === last || (showNow && Math.abs(nowAt - h - 0.2) < 0.75)) && 'invisible')}>{String(h % 24).padStart(2, '0')}:00</span>
                <span className="absolute bottom-0 left-0 top-8 border-l-2 border-border" aria-hidden />
                {h < last && <button type="button" aria-label={`Add an event at ${h}:00`} onClick={() => { const at = new Date(day); at.setHours(h, 0, 0, 0); onAdd(at); }} className="absolute bottom-0 left-0.5 right-0.5 top-8 rounded-xl transition-colors hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />}
              </div>
            ))}
            {placed.map(({ key, event, from, to, row }) => (
              <button
                key={key} type="button" onClick={() => onOpen(event)} title={event.title}
                className="absolute flex flex-col justify-center overflow-hidden rounded-2xl px-3.5 text-left transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                style={{ left: `calc(${x(from)} + 2px)`, width: `calc(${((to - from) / (last - first)) * 100}% - 6px)`, top: row * ROW + 44, height: ROW - 10, background: event.color, color: textOn(event.color) }}
              >
                <span className="truncate text-[17px] font-bold leading-tight tracking-[-0.02em]">{event.title}</span>
                <span className="truncate text-[13px] font-medium">{format(new Date(event.start_at), 'HH:mm')} to {format(new Date(event.end_at), 'HH:mm')}{event.location && `, ${event.location}`}</span>
              </button>
            ))}
            {showNow && (
              <div className="pointer-events-none absolute inset-y-0" style={{ left: x(nowAt) }}>
                <span className="absolute -top-0.5 -translate-x-1/2 rounded-lg bg-mark px-2 py-0.5 text-sm font-bold tabular-nums text-mark-foreground">{format(now, 'HH:mm')}</span>
                <span className="absolute bottom-0 top-7 -translate-x-1/2 border-l-[3px] border-foreground" aria-hidden />
              </div>
            )}
          </div>
        </div>
      </Block>
      {(allDay.length > 0 || due.length > 0) && (
        <div className={cn('grid gap-3 sm:gap-4', allDay.length > 0 && due.length > 0 && 'lg:grid-cols-2')}>
          {allDay.length > 0 && (
            <Block tone="mint"><h3 className="text-base font-semibold tracking-normal">All day</h3>
              <ul className="mt-2 divide-y-2 divide-border">{allDay.map((e) => <li key={e.key}><button type="button" onClick={() => onOpen(e.event)} className="w-full rounded-lg py-3 text-left text-xl font-bold leading-tight tracking-[-0.03em] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{e.event.title}</button></li>)}</ul>
            </Block>
          )}
          {due.length > 0 && (
            <Block tone="sun"><h3 className="text-base font-semibold tracking-normal">Tasks due this day</h3>
              <ul className="mt-2 divide-y-2 divide-border">{due.map((t) => <li key={t.id}><button type="button" onClick={() => onTask(t.id)} className="w-full rounded-lg py-3 text-left text-xl font-bold leading-tight tracking-[-0.03em] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{t.title}</button></li>)}</ul>
            </Block>
          )}
        </div>
      )}
    </div>
  );
}
