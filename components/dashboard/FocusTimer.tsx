'use client';

import { useCallback, useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Plus, X } from 'lucide-react';
import { WMark } from '@/components/ui/block';
import { api, timezone } from '@/lib/client/api';
import type { ToolResult } from '@/lib/tools/registry';
import { cn } from '@/lib/utils';

const ROUND_MS = 5 * 60_000;
const FALLBACK = { title: 'Open what you need and look at it for one minute', detail: 'You do not have to finish. You only have to begin.' };
type Step = { title: string; detail: string | null };

/**
 * Five minutes on one task, full screen. The first step is written by the
 * "Get unstuck" tool, and kept so that opening it twice costs one request.
 */
export function FocusTimer({ task, workspaceId, onClose, onDone }: {
  task: { id: string; title: string } | null; workspaceId?: string; onClose: () => void; onDone: () => void;
}) {
  return (
    <Dialog.Root open={!!task} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Content aria-describedby={undefined} className="tone-blue fixed inset-0 z-50 overflow-y-auto data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:duration-300">
          {task && <Round key={task.id} task={task} workspaceId={workspaceId} onClose={onClose} onDone={onDone} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Round({ task, workspaceId, onClose, onDone }: { task: { id: string; title: string }; workspaceId?: string; onClose: () => void; onDone: () => void }) {
  const [endsAt, setEndsAt] = useState(() => Date.now() + ROUND_MS);
  const [now, setNow] = useState(() => Date.now());
  const [step, setStep] = useState<Step | null>(null);
  const left = Math.max(0, endsAt - now);
  const over = left === 0;
  const clock = `${Math.floor(Math.ceil(left / 1000) / 60)}:${String(Math.ceil(left / 1000) % 60).padStart(2, '0')}`;

  useEffect(() => {
    if (over) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [over]);

  // The time stays visible in the browser tab while they work elsewhere.
  useEffect(() => {
    const before = document.title;
    return () => { document.title = before; };
  }, []);
  useEffect(() => { document.title = over ? 'Time is up | Waw' : `${clock} ${task.title}`; }, [clock, over, task.title]);

  const loadStep = useCallback(async () => {
    const key = `waw-step:${task.id}:${task.title}`;
    const saved = sessionStorage.getItem(key);
    if (saved) { setStep(JSON.parse(saved)); return; }
    try {
      const result = await api<ToolResult>('/api/tools/run', { workspaceId, tool: 'unstuck', input: { task: task.title, why: "Don't know where to start" }, timezone: timezone() });
      const first = result.type === 'list' ? result.items[0] : undefined;
      if (!first) throw new Error('No step');
      sessionStorage.setItem(key, JSON.stringify(first));
      setStep(first);
    } catch {
      setStep(FALLBACK);
    }
  }, [task.id, task.title, workspaceId]);
  useEffect(() => { void loadStep(); }, [loadStep]);

  const button = 'inline-flex h-14 items-center gap-2.5 rounded-2xl px-6 text-[17px] font-bold transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1257E0]';
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden p-5 sm:p-10">
      <WMark className="absolute -bottom-[12vw] -right-[8vw] w-[72vw] text-[color:var(--shape)]" />
      <div className="relative flex items-start justify-between gap-6">
        <Dialog.Title className="max-w-3xl text-2xl font-bold leading-tight sm:text-3xl">{task.title}</Dialog.Title>
        <Dialog.Close aria-label="Close the timer" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-secondary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><X className="h-5 w-5" aria-hidden /></Dialog.Close>
      </div>
      <p role="timer" aria-label={over ? 'Time is up' : `${clock} left`} className={cn('display relative my-auto py-6 tabular-nums', over ? 'text-[clamp(3.5rem,11vw,10rem)]' : 'text-[clamp(8rem,31vw,27rem)] leading-[0.85] tracking-[-0.07em]')}>
        {over ? 'You started. That was the hard part.' : clock}
      </p>
      <div className="relative flex flex-wrap items-end justify-between gap-x-12 gap-y-7">
        <div className="min-h-24 max-w-2xl" aria-live="polite">
          {over ? <p className="text-xl leading-snug">Keep going while it is easy, or leave the rest for later.</p>
            : step ? <><p className="text-2xl font-bold leading-snug sm:text-3xl">{step.title}</p>{step.detail && <p className="mt-2 text-lg leading-snug text-muted-foreground">{step.detail}</p>}</>
            : <p className="animate-pulse text-xl text-muted-foreground">Finding a small first step</p>}
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={onDone} className={cn(button, 'bg-primary text-primary-foreground')}><Check className="h-5 w-5" aria-hidden /> It is done</button>
          <button type="button" onClick={() => { setNow(Date.now()); setEndsAt((over ? Date.now() : endsAt) + ROUND_MS); }} className={cn(button, 'bg-secondary hover:bg-accent')}><Plus className="h-5 w-5" aria-hidden /> 5 more minutes</button>
        </div>
      </div>
    </div>
  );
}
