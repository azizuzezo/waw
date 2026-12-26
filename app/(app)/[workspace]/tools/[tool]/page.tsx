'use client';

import Link from 'next/link';
import { notFound, useParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { MicButton } from '@/components/assistant/MicButton';
import { ToolOutput } from '@/components/tools/ToolOutput';
import { Block } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { Field, fieldClass, selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorText, timezone } from '@/lib/client/api';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { findTool, TOOL_CATEGORIES, type ToolResult } from '@/lib/tools/registry';

export default function ToolPage() {
  const { tool: id } = useParams<{ tool: string }>();
  const tool = findTool(id);
  const { currentWorkspace } = useWorkspaceStore();
  const [input, setInput] = useState<Record<string, string>>(() =>
    Object.fromEntries((tool?.fields ?? []).map((f) => [f.id, f.options?.[0] ?? ''])));
  const [result, setResult] = useState<ToolResult | null>(null);
  const [runs, setRuns] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const output = useRef<HTMLElement>(null);
  if (!tool) notFound();

  const ready = tool.fields.every((f) => f.optional || input[f.id]?.trim());
  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    setError('');
    // On a phone the answer is below the form, so bring it into view.
    if (window.innerWidth < 1024) setTimeout(() => output.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    try {
      setResult(await api<ToolResult>('/api/tools/run', { workspaceId: currentWorkspace?.id, tool: tool.id, input, timezone: timezone() }));
      setRuns((n) => n + 1);
    } catch (cause) {
      setResult(null);
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Link href={`/${currentWorkspace?.slug}/tools`} className="-ml-2 inline-flex h-11 items-center gap-2 rounded-xl px-2 font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All tools
      </Link>
      <div className="mt-2 grid grid-cols-1 items-stretch gap-3 pb-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Block tone={TOOL_CATEGORIES.find((c) => c.id === tool.category)!.tone} order={0}><form onSubmit={run} className="space-y-5">
          <div>
            <h1 className="display text-[2.5rem] sm:text-[3.25rem]">{tool.name}</h1>
            <p className="mt-3 pb-3 text-[17px] leading-snug text-muted-foreground">{tool.description}</p>
          </div>
          {tool.fields.map((f) => {
            const props = { id: `tool-${f.id}`, value: input[f.id], onChange: (e: { target: { value: string } }) => setInput((v) => ({ ...v, [f.id]: e.target.value })) };
            return (
              <Field key={f.id} label={f.label} htmlFor={props.id} optional={f.optional}>
                {f.kind === 'long' ? (
                  <div className="relative">
                    <textarea {...props} rows={4} maxLength={20_000} placeholder={f.placeholder} className={`${fieldClass} grow max-h-96 min-h-32 pr-14 text-[17px] leading-snug`} />
                    <span className="absolute bottom-2 right-2"><MicButton exact disabled={busy} onText={(said) => setInput((v) => ({ ...v, [f.id]: v[f.id] ? `${v[f.id]} ${said}` : said }))} /></span>
                  </div>
                )
                  : f.kind === 'choice' ? <select {...props} className={selectClass}>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
                  : <Input {...props} type={f.kind === 'date' ? 'date' : 'text'} maxLength={500} placeholder={f.placeholder} />}
              </Field>
            );
          })}
          <Button type="submit" size="xl" loading={busy} disabled={!ready} className="w-full sm:w-auto">{busy ? 'Working on it' : result ? 'Do it again' : tool.action}</Button>
        </form></Block>

        <section ref={output} aria-label="Result" aria-live="polite" aria-busy={busy} className="tone-fog scroll-mt-4 rounded-3xl p-5 sm:rounded-4xl sm:p-7 lg:min-h-[32rem]">
          {busy ? (
            <div className="space-y-3"><Skeleton className="h-4 w-11/12 bg-border" /><Skeleton className="h-4 w-4/5 bg-border" /><Skeleton className="h-4 w-10/12 bg-border" /><Skeleton className="h-4 w-1/2 bg-border" /></div>
          ) : error ? <p role="alert" className="text-[15px]">{error}</p>
            : result ? <ToolOutput key={runs} result={result} title={tool.name} />
            : <p className="max-w-md text-2xl font-semibold leading-tight tracking-[-0.03em] text-muted-foreground">{tool.fields.length ? 'Your result shows up here. It is not saved until you save it.' : 'Uses the open tasks assigned to you, or to nobody.'}</p>}
        </section>
      </div>
    </div>
  );
}
