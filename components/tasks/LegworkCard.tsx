'use client';

import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { toast } from 'sonner';
import { ListenButton } from '@/components/common/ListenButton';
import { CopyButton, StepList } from '@/components/tools/ToolOutput';
import { Button } from '@/components/ui/button';
import { api, errorText, timezone } from '@/lib/client/api';
import type { Legwork, LegworkResult } from '@/lib/legwork';
import type { Task } from '@/types';

const WAITING = ['Searching for the official page', 'Reading what it asks for', 'Checking costs and how long it takes', 'Putting the steps in order'];

/**
 * An agent looks up what the task takes and leaves its notes here. It works
 * on Sarvam's side, so the person can close the task and come back.
 */
export function LegworkCard({ task }: { task: Task & { legwork?: Legwork | null } }) {
  const kept = task.legwork;
  const [result, setResult] = useState<LegworkResult | null>(kept?.status === 'ready' ? kept.result : null);
  const [working, setWorking] = useState(kept?.status === 'working');
  const [tick, setTick] = useState(0);
  const { id: taskId, workspace_id: workspaceId } = task;

  const ask = useCallback((start?: boolean) =>
    api<{ status: 'none' | 'working' | 'ready'; result?: LegworkResult }>('/api/legwork', { workspaceId, taskId, timezone: timezone(), start }), [workspaceId, taskId]);

  useEffect(() => {
    if (!working) return;
    let stopped = false;
    const poll = async () => {
      while (!stopped) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        if (stopped) return;
        setTick((n) => n + 1);
        try {
          const now = await ask();
          if (stopped || now.status === 'working') continue;
          if (now.result) setResult(now.result);
          setWorking(false);
        } catch (error) {
          if (stopped) return;
          setWorking(false);
          toast.error(errorText(error));
        }
      }
    };
    void poll();
    return () => { stopped = true; };
  }, [working, ask]);

  const start = async () => {
    setTick(0);
    setWorking(true);
    try {
      await ask(true);
      setResult(null);
    } catch (error) {
      setWorking(false);
      toast.error(errorText(error));
    }
  };

  if (working) {
    return (
      <section aria-live="polite" className="tone-blue rounded-3xl p-5">
        <h3 className="text-xl font-semibold tracking-[-0.03em]">Doing the legwork</h3>
        <p className="mt-1 animate-pulse text-[15px]">{WAITING[Math.min(tick >> 1, WAITING.length - 1)]}</p>
        <p className="mt-3 text-sm text-muted-foreground">This takes about 20 seconds. You can close the task: the notes will be here when you come back.</p>
      </section>
    );
  }
  if (!result) {
    return (
      <section className="tone-blue flex flex-wrap items-center justify-between gap-3 rounded-3xl px-5 py-4">
        <p className="min-w-0 flex-1 basis-60 text-[15px] leading-snug"><span className="block font-semibold">Let Waw do the legwork</span><span className="text-muted-foreground">It searches the web and brings back what you need, the cost, the steps and the links.</span></p>
        <Button type="button" onClick={start}><Search aria-hidden /> Look it up</Button>
      </section>
    );
  }
  return (
    <section aria-label="Legwork" className="tone-fog space-y-5 rounded-3xl p-5">
      <div>
        <h3 className="text-xl font-semibold tracking-[-0.03em]">What Waw found out</h3>
        <p className="mt-2 text-[15px] leading-relaxed">{result.summary}</p>
        <div className="mt-3 flex flex-wrap gap-2"><ListenButton text={`${result.summary}\n${result.steps.join('\n')}`} /></div>
      </div>
      {(result.cost || result.time) && (
        <dl className="grid gap-x-5 gap-y-3 text-[15px] sm:grid-cols-2">
          {result.cost && <div><dt className="text-[13px] text-muted-foreground">Cost</dt><dd className="font-medium leading-snug">{result.cost}</dd></div>}
          {result.time && <div><dt className="text-[13px] text-muted-foreground">How long</dt><dd className="font-medium leading-snug">{result.time}</dd></div>}
        </dl>
      )}
      {result.needs.length > 0 && (
        <div><h4 className="font-semibold">Have ready</h4><ul className="mt-1.5 list-disc space-y-1 pl-5 text-[15px] leading-snug marker:text-muted-foreground">{result.needs.map((n) => <li key={n}>{n}</li>)}</ul></div>
      )}
      {result.steps.length > 0 && <div><h4 className="mb-2 font-semibold">Steps</h4><StepList items={result.steps.map((title) => ({ title, detail: null, due_date: null }))} /></div>}
      {result.message && <div><h4 className="font-semibold">Ready to send</h4><p className="mt-2 whitespace-pre-line rounded-2xl bg-card p-4 text-[15px] leading-relaxed">{result.message}</p><div className="mt-2"><CopyButton text={result.message} /></div></div>}
      {result.sources.length > 0 ? (
        <div>
          <h4 className="font-semibold">Where this comes from</h4>
          <ul className="mt-1.5 space-y-1.5 text-[15px]">
            {result.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer nofollow" className="inline-flex items-start gap-1.5 font-medium text-primary hover:underline"><ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden /> {s.title}</a></li>)}
          </ul>
        </div>
      ) : <p className="text-sm text-muted-foreground">No page backs this up, so treat it as general advice.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p className="text-[13px] text-muted-foreground">Rules and prices change. Check the links before you pay.</p>
        <Button type="button" size="sm" variant="ghost" className="h-9" onClick={start}>Look again</Button>
      </div>
    </section>
  );
}
