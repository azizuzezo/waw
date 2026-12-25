'use client';

import { useRef, useState } from 'react';
import { AlarmClock, ArrowUp, Calendar, FolderKanban, MessageCircle, Moon, NotebookPen, Play, Plus, ScanText, SquareCheck, Sun, Users, Wrench, X } from 'lucide-react';
import { WMark } from '@/components/ui/block';
import { useThemeSwitch } from '@/components/ui/theme-toggle';
import { cn } from '@/lib/utils';
import { Papers } from './Papers';
import { hour, readTask } from './readTask';
import { SpendChart } from './SpendChart';
import { useCountdown } from './useCountdown';

interface Task { id: number; title: string; note: string; step: string; at?: number; day?: string; done?: boolean }

const FIRST: Task[] = [
  { id: 1, title: 'Call the plumber about the kitchen tap', note: '2 days late, Home', step: 'Search for a local plumber and save one number' },
  { id: 2, title: 'Pay the hosting invoice', note: 'Due tonight, Work', step: 'Open the invoice email and copy the payment number' },
  { id: 3, title: 'Upload the edited product photos', note: 'Due today, Work', step: 'Open the folder and pick the first three' },
];
const TRY = ['Call mom at 3pm', 'Send the report tomorrow at 9', 'Buy milk'];
const RAIL = [MessageCircle, SquareCheck, AlarmClock, Calendar, ScanText, Wrench, NotebookPen, FolderKanban, Users];

const OPENS = 8;
const CLOSES = 20;
const NOW = 8 + 47 / 60;
const HOURS = Array.from({ length: CLOSES - OPENS }, (_, i) => OPENS + i);
const WIDE = 2.4; // hours an event covers on the line, so its name fits
const across = (at: number) => ((at - OPENS) / (CLOSES - OPENS)) * 100;

/** Rows for events, so that two close together do not cover each other. */
function rows<T extends { at: number }>(events: T[]) {
  const ends: number[] = [];
  return [...events].sort((a, b) => a.at - b.at).map((e) => {
    const left = Math.min(Math.max(e.at, OPENS), CLOSES - WIDE);
    const free = ends.findIndex((end) => end <= left);
    const row = free < 0 ? ends.length : free;
    ends[row] = left + WIDE;
    return { ...e, left, row };
  });
}

/** The Today page as a working miniature. Everything stays in this component; nothing is sent or saved. */
export function TodayPreview() {
  const { mounted, isDark, toggle } = useThemeSwitch();
  const [tasks, setTasks] = useState(FIRST);
  const [current, setCurrent] = useState(1);
  const [text, setText] = useState('');
  const [chat, setChat] = useState<{ you: string; waw: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const nextId = useRef(FIRST.length + 1);
  const timer = useCountdown(300);

  const started = timer.running || timer.left < 300;
  const today = tasks.filter((t) => !t.day);
  const open = today.filter((t) => !t.done);
  const focus = open.find((t) => t.id === current) ?? open[0];
  const chips = tasks.filter((t) => !t.done && t.at === undefined);
  const events = rows([
    { id: 0, title: 'Supplier visit', at: 9 },
    ...open.flatMap((t) => (t.at === undefined ? [] : [{ id: t.id, title: t.title, at: t.at }])),
  ]);
  const height = Math.max(3, ...events.map((e) => e.row + 1)) * 3.75 + 3;

  const change = (id: number, patch: Partial<Task>) => setTasks((all) => all.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  const later = () => {
    timer.reset();
    if (focus) setCurrent(open[(open.indexOf(focus) + 1) % open.length].id);
  };
  const finish = () => {
    later();
    if (focus) change(focus.id, { done: true });
  };
  const giveTime = (t: Task) => {
    if (t.day) return;
    const free = [11, 14, 17, 12, 15, 10, 13, 16].find((h) => !events.some((e) => Math.floor(e.at) === h));
    change(t.id, { at: free ?? 11 });
  };
  const add = (words: string) => {
    const read = readTask(words);
    if (!read) return;
    const { title, at, day } = read;
    const when = [day ?? (at === undefined ? '' : 'today'), at === undefined ? '' : `at ${hour(at)}`].filter(Boolean).join(' ');
    setTasks((all) => [...all, {
      id: nextId.current++, title, day: day && when, at: day ? undefined : at,
      note: when ? `For ${when}` : 'No date', step: 'Do the smallest part of it that you can finish now',
    }]);
    setChat({ you: words.trim(), waw: when ? `Added "${title}" for ${when}.` : `Added "${title}". Give it a time when you know one.` });
    setText('');
  };

  const pane = 'tone-fog min-w-0 rounded-3xl p-4 sm:p-5';
  const pill = 'inline-flex h-11 items-center gap-2 rounded-full px-5 font-semibold transition-transform active:scale-[0.98]';

  return (
    <div role="region" aria-label="Working preview of the Today page" className="on-sky relative flex gap-5 p-3 sm:p-5">
      <div className="hidden w-11 shrink-0 flex-col items-center gap-2 lg:flex">
        <WMark className="mb-3 mt-1 h-7 w-8 text-primary" />
        <span aria-hidden className="grid h-10 w-10 place-items-center rounded-full bg-foreground text-background"><Sun className="h-[18px] w-[18px]" /></span>
        {RAIL.map((Icon, i) => <span key={i} aria-hidden className="grid h-10 w-10 place-items-center rounded-full bg-muted"><Icon className="h-[18px] w-[18px]" /></span>)}
        <button type="button" onClick={(e) => toggle(e.currentTarget)} aria-label={isDark ? 'Use light theme' : 'Use dark theme'} className="mt-auto grid h-11 w-11 place-items-center rounded-full bg-secondary transition-colors hover:bg-accent">
          {mounted && isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>
        <span aria-hidden className="grid h-10 w-10 place-items-center rounded-full bg-mark font-semibold text-mark-foreground">D</span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 px-1">
          <div>
            <p className="display text-3xl sm:text-[2.6rem]">Good morning, Dewi</p>
            <p className="mt-1 text-muted-foreground">Friday 25 December. {open.length === 0 ? 'Nothing left today, you are free.' : `${open.length} ${open.length === 1 ? 'thing' : 'things'} today, then you are free.`}</p>
          </div>
          <div className="flex items-center gap-6">
            <p className="leading-tight"><span className="display block text-2xl tabular-nums">{1 + today.length - open.length} of {1 + today.length}</span><span className="text-sm text-muted-foreground">done today</span></p>
            <button type="button" onClick={() => input.current?.focus()} className={cn(pill, 'bg-foreground text-background hover:bg-foreground/85')}><Plus aria-hidden className="h-4 w-4" />Add</button>
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-12">
          <div className="tone-blue relative flex min-h-[21rem] flex-col overflow-hidden rounded-3xl p-5 sm:p-6 lg:col-span-4">
            <WMark className="absolute -bottom-20 -right-14 w-80 max-w-none text-[color:var(--shape)]" />
            {focus ? (
              <>
                <p className="relative text-sm font-semibold">{timer.running ? 'Started' : 'Start here'}: {focus.note}</p>
                <p className="relative mt-2 line-clamp-3 break-words text-[1.65rem] font-semibold leading-tight tracking-[-0.03em]">{focus.title}</p>
                {started && <p role="timer" className="display relative mt-4 text-6xl tabular-nums">{timer.clock}</p>}
                <div className="relative mt-auto pt-5">
                  <p className="rounded-2xl bg-secondary px-4 py-3 leading-snug"><span className="block text-sm text-muted-foreground">First step, 5 minutes</span><span className="font-semibold">{focus.step}</span></p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {started
                      ? <button type="button" onClick={finish} className={cn(pill, 'bg-primary text-primary-foreground')}>Done</button>
                      : <button type="button" onClick={timer.start} className={cn(pill, 'bg-primary text-primary-foreground')}><Play aria-hidden className="h-4 w-4" />Start 5 minutes</button>}
                    {started
                      ? <button type="button" onClick={timer.reset} className={cn(pill, 'bg-secondary hover:bg-accent')}>Stop</button>
                      : open.length > 1 && <button type="button" onClick={later} className={cn(pill, 'bg-secondary hover:bg-accent')}>Later</button>}
                  </div>
                </div>
              </>
            ) : (
              <>
                <p className="relative text-[1.65rem] font-semibold leading-tight tracking-[-0.03em]">That was everything for today.</p>
                <button type="button" onClick={() => { setTasks(FIRST); setCurrent(1); setChat(null); }} className={cn(pill, 'relative mt-auto self-start bg-primary text-primary-foreground')}>Start the day again</button>
              </>
            )}
          </div>

          <div className={cn(pane, 'flex flex-col lg:col-span-8')}>
            <p className="font-semibold">Your day</p>
            <p className="text-sm text-muted-foreground">{chips.some((t) => !t.day) ? 'Press a task to give it time' : 'Everything for today has a time'}</p>
            <div className="mt-3 flex min-h-11 flex-wrap gap-2">
              {chips.map((t) => t.day
                ? <span key={t.id} className="rise inline-flex h-11 max-w-full items-center gap-2 rounded-full bg-muted px-4 text-sm"><span className="truncate">{t.title}</span><span className="whitespace-nowrap text-muted-foreground">{t.day}</span></span>
                : <button key={t.id} type="button" onClick={() => giveTime(t)} className="rise inline-flex h-11 max-w-full items-center rounded-full bg-card px-4 text-sm font-medium text-card-foreground transition-colors hover:bg-accent sm:max-w-60"><span className="truncate">{t.title}</span></button>)}
            </div>
            <div className="mt-3 flex-1 overflow-x-auto rounded-2xl bg-card text-card-foreground">
              <div className="relative min-w-[46rem]" style={{ height: `${height}rem` }}>
                {HOURS.map((h) => (
                  <span key={h} aria-hidden className="absolute inset-y-0 border-l border-dashed border-border" style={{ left: `${across(h)}%` }}>
                    {h > OPENS && <span className="absolute left-1.5 top-2.5 text-xs tabular-nums text-muted-foreground">{hour(h)}</span>}
                  </span>
                ))}
                <span aria-hidden className="absolute bottom-0 top-2 border-l-2 border-foreground" style={{ left: `${across(NOW)}%` }} />
                <span className="absolute top-1.5 z-[1] translate-x-[calc(-100%+1px)] rounded-full rounded-br-none bg-foreground px-2 text-xs font-semibold leading-6 tabular-nums text-background" style={{ left: `${across(NOW)}%` }}>08:47</span>
                {events.map((e) => {
                  const place = { left: `calc(${across(e.left)}% + 4px)`, top: `${e.row * 3.75 + 2.6}rem`, width: `calc(${(WIDE / (CLOSES - OPENS)) * 100}% - 8px)` };
                  const look = 'absolute flex h-[3.35rem] flex-col justify-center rounded-2xl px-3.5 text-left leading-tight';
                  return e.id === 0
                    ? <span key={0} className={cn(look, 'bg-mark text-mark-foreground')} style={place}><span className="truncate text-sm font-semibold">{e.title}</span><span className="text-xs">09:00, Cimahi</span></span>
                    : (
                      <button key={e.id} type="button" onClick={() => change(e.id, { at: undefined })} aria-label={`${e.title}, ${hour(e.at)}. Take off the line`} className={cn(look, 'rise group bg-primary pr-8 text-primary-foreground')} style={place}>
                        <span className="w-full truncate text-sm font-semibold">{e.title}</span><span className="text-xs tabular-nums">{hour(e.at)}</span>
                        <X aria-hidden className="absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70 group-hover:opacity-100" />
                      </button>
                    );
                })}
              </div>
            </div>
          </div>

          <div className={cn(pane, 'flex min-h-[20rem] flex-col lg:col-span-4')}>
            <p className="font-semibold">Ask Waw</p>
            <div role="status" className="mt-3 space-y-2">
              {chat && (
                <div key={chat.waw} className="space-y-2">
                  <p className="rise ml-auto w-fit max-w-[90%] break-words rounded-2xl rounded-br-md bg-foreground px-4 py-2 text-background">{chat.you}</p>
                  <p className="rise w-fit max-w-[90%] break-words rounded-2xl rounded-bl-md bg-card px-4 py-2 text-card-foreground" style={{ '--i': 5 } as React.CSSProperties}>{chat.waw}</p>
                </div>
              )}
            </div>
            <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
              {TRY.map((t) => <button key={t} type="button" onClick={() => add(t)} className="min-h-11 rounded-full bg-muted px-4 text-left text-sm font-medium transition-colors hover:bg-accent">{t}</button>)}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); add(text); }} className="mt-3 flex items-center rounded-full bg-card p-1.5 pl-5 text-card-foreground has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring">
              <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={90} autoComplete="off" enterKeyHint="send" aria-label="What needs doing?" placeholder="What needs doing?" className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground" />
              <button type="submit" disabled={!text.trim()} aria-label="Add the task" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-45"><ArrowUp aria-hidden className="h-5 w-5" /></button>
            </form>
          </div>

          <div className={cn(pane, 'lg:col-span-5')}>
            <p className="mb-6 font-semibold">Papers with a date</p>
            <Papers compact />
          </div>
          <div className={cn(pane, 'min-h-[17rem] lg:col-span-3')}><SpendChart compact /></div>
        </div>
      </div>
    </div>
  );
}
