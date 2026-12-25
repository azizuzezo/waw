'use client';

import { useEffect, useRef, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { format, isToday } from 'date-fns';
import { textOn } from '@/lib/colors';
import { cn } from '@/lib/utils';

export interface LineItem { key: string; title: string; detail?: string | null; start: string; end: string; color: string; onOpen: () => void }

const MIN_HOUR = 76; // px. Wide screens stretch the hours to show the whole day.
const ROW = 62;
const TOP = 36;
const ROOM = 1.75; // hours a short item takes up, so its name can be read
const hourOf = (iso: string) => { const d = new Date(iso); return d.getHours() + d.getMinutes() / 60; };
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/**
 * One day from left to right. Items that overlap go onto rows below each
 * other. Every hour can be clicked, and tasks can be dropped on it.
 */
export function DayLine({ day, items, rows: minRows = 4, onAdd, className }: {
  day: Date; items: LineItem[]; rows?: number; onAdd?: (at: Date) => void; className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t); }, []);

  const rows: number[] = [];
  const placed = [...items].sort((a, b) => hourOf(a.start) - hourOf(b.start)).map((item) => {
    const starts = hourOf(item.start);
    const from = Math.min(starts, 24 - ROOM);
    const to = Math.min(24, Math.max(starts + (+new Date(item.end) - +new Date(item.start)) / 36e5, from + ROOM));
    let row = rows.findIndex((end) => end <= from);
    if (row < 0) row = rows.length;
    rows[row] = to;
    return { item, from, to, row };
  });
  const current = isToday(day);
  const nowAt = now.getHours() + now.getMinutes() / 60;
  const first = Math.floor(Math.min(7, current ? nowAt : 7, ...placed.map((p) => p.from)));
  const last = Math.ceil(Math.max(21, current ? nowAt : 21, ...placed.map((p) => p.to)));
  const span = last - first;
  const x = (hour: number) => `${((hour - first) / span) * 100}%`;
  const focusAt = current ? nowAt - 1.5 : (placed[0]?.from ?? 8) - 0.5;

  // Open on the part of the day that matters.
  useEffect(() => {
    const el = box.current;
    el?.scrollTo({ left: Math.max(0, ((focusAt - first) / span) * el.scrollWidth) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [+day, first, last]);

  return (
    <div ref={box} className={cn('kanban-scroll overflow-x-auto overflow-y-hidden rounded-[1.25rem] bg-card px-4 pt-3', className)}>
      <div className="relative h-full" style={{ minWidth: span * MIN_HOUR, minHeight: Math.max(minRows, rows.length) * ROW + TOP + 4 }}>
        {Array.from({ length: span }, (_, i) => first + i).map((h) => {
          const at = new Date(day);
          at.setHours(h, 0, 0, 0);
          return <Hour key={h} at={at} left={x(h)} width={`${100 / span}%`} hideLabel={current && nowAt - h > -0.6 && nowAt - h < 0.95} onAdd={onAdd ? () => onAdd(at) : undefined} />;
        })}
        {placed.map(({ item, from, to, row }) => {
          const past = +new Date(item.end) < +now;
          return (
            <button
              key={item.key} type="button" onClick={item.onOpen} title={item.title}
              className={cn('absolute flex flex-col justify-center overflow-hidden rounded-2xl px-3.5 text-left transition-transform hover:-translate-y-0.5', FOCUS)}
              style={{
                left: `calc(${x(from)} + 2px)`, width: `calc(${((to - from) / span) * 100}% - 6px)`, top: row * ROW + TOP, height: ROW - 8,
                ...(past ? { background: 'repeating-linear-gradient(135deg, var(--border) 0 6px, transparent 6px 12px), var(--card)', color: 'var(--muted-foreground)' } : { background: item.color, color: textOn(item.color) }),
              }}
            >
              <span className="w-full truncate font-semibold leading-tight tracking-[-0.01em]">{item.title}</span>
              <span className="w-full truncate text-xs">{format(new Date(item.start), 'HH:mm')}{item.detail && `, ${item.detail}`}</span>
            </button>
          );
        })}
        {current && (
          <div className="pointer-events-none absolute inset-y-0 z-10" style={{ left: x(nowAt) }}>
            <span className="absolute -top-0.5 -translate-x-1/2 rounded-full bg-foreground px-2.5 py-0.5 text-xs font-semibold tabular-nums text-background">{format(now, 'HH:mm')}</span>
            <span className="absolute bottom-2 top-5 -translate-x-1/2 border-l-2 border-foreground" aria-hidden />
          </div>
        )}
      </div>
    </div>
  );
}

function Hour({ at, left, width, hideLabel, onAdd }: { at: Date; left: string; width: string; hideLabel: boolean; onAdd?: () => void }) {
  const label = format(at, 'HH:mm');
  const { setNodeRef, isOver } = useDroppable({ id: `hour:${at.toISOString()}`, data: { at: at.toISOString(), label } });
  return (
    <div ref={setNodeRef} className="absolute inset-y-0" style={{ left, width }}>
      <span className={cn('text-xs font-medium tabular-nums text-muted-foreground', hideLabel && 'invisible')}>{label}</span>
      <span className="absolute bottom-2 left-0 top-6 border-l border-dashed border-input/60" aria-hidden />
      {onAdd
        ? <button type="button" aria-label={`Add an event at ${label}`} onClick={onAdd} className={cn('absolute inset-x-0.5 bottom-2 top-7 rounded-xl transition-colors hover:bg-foreground/5', FOCUS, isOver && 'bg-primary/20 ring-2 ring-primary')} />
        : <span className="absolute inset-x-0.5 bottom-2 top-7 rounded-xl" aria-hidden />}
    </div>
  );
}
