'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check, Copy, NotebookPen, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ListenButton } from '@/components/common/ListenButton';
import { Button } from '@/components/ui/button';
import { RichLines } from '@/components/ui/rich-lines';
import { whenText } from '@/lib/client/dates';
import { addTasks, saveNote } from '@/lib/client/save';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import type { ToolResult } from '@/lib/tools/registry';
import { cn } from '@/lib/utils';
import { useLocaleTag } from '@/lib/i18n/locale-context';

const plain = (text: string) => text.replace(/\*\*([^*]+)\*\*/g, '$1');

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button" variant="outline" size="sm" className="h-9"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(plain(text));
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          toast.error('Copying is blocked in this browser. Select the text instead.');
        }
      }}
    >
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? 'Copied' : label}
    </Button>
  );
}

function SaveNote({ title, text }: { title: string; text: string }) {
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const [state, setState] = useState<'idle' | 'busy' | string>('idle');
  if (state !== 'idle' && state !== 'busy') {
    return <Link href={`/${currentWorkspace?.slug}/notes?open=${state}`} className="inline-flex h-9 items-center px-2 text-[13px] font-semibold text-primary hover:underline">Open the note</Link>;
  }
  return (
    <Button
      type="button" variant="ghost" size="sm" className="h-9" loading={state === 'busy'}
      onClick={async () => {
        setState('busy');
        try {
          setState(await saveNote({ workspaceId: currentWorkspace!.id, userId: currentUser!.id }, title, plain(text)));
        } catch {
          setState('idle');
          toast.error('The note could not be saved.');
        }
      }}
    >
      <NotebookPen aria-hidden /> Save as note
    </Button>
  );
}

/** Steps with checkboxes that can go straight to the board. */
export function StepList({ items }: { items: { title: string; detail: string | null; due_date: string | null }[] }) {
  useLocaleTag();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const [off, setOff] = useState<number[]>([]);
  const [state, setState] = useState<'idle' | 'busy' | 'saved'>('idle');
  const chosen = items.filter((_, i) => !off.includes(i));
  const add = async () => {
    setState('busy');
    try {
      await addTasks({ workspaceId: currentWorkspace!.id, userId: currentUser!.id }, chosen.map((i) => ({ title: i.title, detail: i.detail, dueDate: i.due_date })));
      setState('saved');
    } catch {
      setState('idle');
      toast.error('The tasks could not be added.');
    }
  };
  return (
    <div>
      <ol className="space-y-2">
        {items.map((item, i) => (
          <li key={i}>
            <label className={cn('flex cursor-pointer gap-3 rounded-2xl bg-card px-5 py-4', off.includes(i) && 'opacity-60')}>
              <input
                type="checkbox" checked={!off.includes(i)} disabled={state !== 'idle'} className="mt-1 h-4 w-4 shrink-0 accent-primary"
                onChange={() => setOff((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]))}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold leading-tight tracking-[-0.02em]">{item.title}</span>
                {item.detail && <span className="mt-1 block text-[15px] leading-snug text-muted-foreground">{item.detail}</span>}
              </span>
              {item.due_date && <span className="shrink-0 pt-0.5 text-[13px] font-semibold text-muted-foreground">{whenText(item.due_date, false)}</span>}
            </label>
          </li>
        ))}
      </ol>
      <div className="mt-4">
        {state === 'saved' ? (
          <p className="text-sm font-semibold">Added to your tasks. <Link href={`/${currentWorkspace?.slug}/tasks`} className="text-primary hover:underline">Open the board</Link></p>
        ) : (
          <Button type="button" onClick={add} loading={state === 'busy'} disabled={!chosen.length}><Plus aria-hidden /> Add {chosen.length} to my tasks</Button>
        )}
      </div>
    </div>
  );
}

const VERDICTS = {
  likely: { title: 'This looks like a scam', tone: 'text-destructive' },
  unsure: { title: 'Be careful with this one', tone: 'text-foreground' },
  unlikely: { title: 'No clear signs of a scam', tone: 'text-foreground' },
};

export function ToolOutput({ result, title }: { result: ToolResult; title: string }) {
  useLocaleTag();
  const slug = useWorkspaceStore((s) => s.currentWorkspace?.slug);

  if (result.type === 'text') {
    const parts = result.text.split(/\n\s*-{3,}\s*\n/).filter((p) => p.trim());
    return (
      <div className="space-y-7">
        {parts.map((part, i) => (
          <div key={i}>
            <RichLines text={part} className="text-[17px]" />
            <div className="mt-4 flex flex-wrap gap-1.5"><CopyButton text={part} /><ListenButton text={part} />{parts.length === 1 && <SaveNote title={title} text={part} />}</div>
          </div>
        ))}
      </div>
    );
  }
  if (result.type === 'list') {
    return <div className="space-y-5"><p className="text-[15px] leading-relaxed">{result.intro}</p><StepList items={result.items} /></div>;
  }
  if (result.type === 'choice') {
    const [best] = result.options;
    return (
      <div>
        <p className="text-sm text-muted-foreground">Best fit</p>
        <h2 className="display mt-1 text-4xl">{best.name}</h2>
        <RichLines text={result.reason} className="mt-3" />
        <h3 className="mt-6 text-sm font-semibold">How the options compare</h3>
        <ul className="mt-2.5 space-y-3">
          {result.options.map((o, i) => (
            <li key={o.name}>
              <div className="flex justify-between gap-4 text-sm"><span className="min-w-0 break-words">{o.name}</span><span className="font-semibold tabular-nums">{Math.round(o.share * 100)}%</span></div>
              <div className="mt-1.5 h-5 overflow-hidden rounded-lg bg-muted"><div className={cn('h-full rounded-lg', i === 0 ? 'bg-primary' : 'bg-muted-foreground/60')} style={{ width: `${Math.max(1, o.share * 100)}%` }} /></div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[13px] text-muted-foreground">The bars show how strongly the model leans, based only on what you wrote.</p>
      </div>
    );
  }
  if (result.type === 'scam') {
    const verdict = VERDICTS[result.verdict];
    return (
      <div>
        <h2 className={cn('display text-4xl sm:text-5xl', verdict.tone)}>{verdict.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{Math.round(result.probability * 100)}% likely to be a scam, judged by the text alone.</p>
        <p className="mt-4 text-[15px] font-medium leading-relaxed">{result.advice}</p>
        {result.signs.length > 0 && <><h3 className="mt-5 text-sm font-semibold">What stands out</h3><RichLines className="mt-2" text={result.signs.map((s) => `- ${s}`).join('\n')} /></>}
        <p className="mt-5 text-[13px] text-muted-foreground">Links and phone numbers were not checked.</p>
      </div>
    );
  }
  if (!result.tasks.length) return <p className="text-[15px]">You have no open tasks. Nothing needs to be first.</p>;
  return (
    <ol className="space-y-2">
      {result.tasks.map((task, i) => (
        <li key={task.number}>
          <Link href={`/${slug}/tasks/${task.number}`} className="flex gap-4 rounded-2xl bg-card px-5 py-4 hover:shadow-[0_0_0_2px_var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="display w-7 shrink-0 text-3xl tabular-nums">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold leading-tight tracking-[-0.02em]">{i === 0 ? <span className="marker">{task.title}</span> : task.title}</span>
              <span className="block text-sm text-muted-foreground">{task.reason}</span>
            </span>
            {task.due && <span className="shrink-0 text-[13px] font-semibold text-muted-foreground">{whenText(task.due, false)}</span>}
          </Link>
        </li>
      ))}
    </ol>
  );
}
