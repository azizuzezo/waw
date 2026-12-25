'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import { DocumentSheet } from '@/components/documents/DocumentSheet';
import { ScanBox } from '@/components/documents/ScanBox';
import { Spending } from '@/components/documents/Spending';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { api, errorText } from '@/lib/client/api';
import { daysUntil, money, whenText } from '@/lib/client/dates';
import { DOCUMENT_CATEGORIES, type DocumentCategory, type DocumentRow } from '@/lib/documents/types';
import { useDocuments } from '@/lib/hooks/useDocuments';
import { cn } from '@/lib/utils';

type View = 'papers' | 'dates' | 'spending';

const nextDate = (d: DocumentRow) => d.dates.filter((x) => daysUntil(x.date) >= 0 && !(d.category === 'bill' && d.spent_on)).sort((a, b) => a.date.localeCompare(b.date))[0];

export default function DocumentsPage() {
  const { documents, setDocuments, failed, reload } = useDocuments();
  const params = useSearchParams();
  const [openId, setOpenId] = useState<string | null>(() => params.get('open'));
  const [view, setView] = useState<View>(() => (params.get('view') === 'spending' ? 'spending' : 'papers'));
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<DocumentCategory | ''>('');

  const ready = useMemo(() => (documents ?? []).filter((d) => d.status === 'ready'), [documents]);
  const pending = (documents ?? []).filter((d) => d.status !== 'ready');
  const q = query.trim().toLowerCase();
  const found = ready.filter((d) => (!category || d.category === category) &&
    (!q || `${d.title} ${d.summary} ${d.facts.map((f) => f.value).join(' ')}`.toLowerCase().includes(q)));
  const dated = ready.flatMap((d) => (d.category === 'bill' && d.spent_on ? [] : d.dates.filter((x) => daysUntil(x.date) >= 0).map((x) => ({ doc: d, ...x }))))
    .sort((a, b) => a.date.localeCompare(b.date));
  const used = Object.keys(DOCUMENT_CATEGORIES).filter((c) => ready.some((d) => d.category === c)) as DocumentCategory[];

  const drop = (id: string) => setDocuments((prev) => prev?.filter((d) => d.id !== id) ?? null);
  const dismiss = async (id: string) => {
    drop(id);
    try { await api(`/api/documents/${id}/file`, undefined, 'DELETE'); } catch (error) { toast.error(errorText(error)); void reload(); }
  };

  return (
    <div>
      <PageHeader title="Documents" description="Every paper you would otherwise lose, with its deadlines and totals pulled out. Private to you unless you share one." />
      <ScanBox onAdded={(doc) => setDocuments((prev) => [doc, ...(prev ?? []).filter((d) => d.id !== doc.id)])} />

      {pending.length > 0 && (
        <ul className="mt-3 divide-y rounded-2xl border px-4">
          {pending.map((d) => (
            <li key={d.id} className="flex min-h-14 items-center gap-3 py-2 text-sm">
              {d.status === 'reading'
                ? <><Spinner className="text-primary" /><span className="min-w-0 flex-1 truncate"><span className="font-semibold">{d.file_name}</span> <span className="text-muted-foreground">is being read, usually about 10 seconds</span></span></>
                : <><span className="min-w-0 flex-1"><span className="font-semibold">{d.file_name}</span> <span className="text-muted-foreground">could not be read. Try a sharper photo with more light.</span></span><Button size="sm" variant="ghost" onClick={() => dismiss(d.id)}>Remove</Button></>}
            </li>
          ))}
        </ul>
      )}

      {failed && !documents && <p role="alert" className="mt-6 rounded-xl bg-muted p-5 text-sm">Your documents could not be loaded. <button type="button" onClick={reload} className="font-semibold text-primary hover:underline">Try again</button></p>}
      {!documents && !failed && <div className="mt-8 space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>}

      {documents && ready.length === 0 && pending.length === 0 && (
        <EmptyState className="mt-6 bg-transparent" title="No papers yet" description="Good ones to start with: the bill due next, your lease, your passport, and today's receipts." />
      )}

      {ready.length > 0 && (
        <>
          <div className="mt-8 flex flex-wrap items-center gap-2.5">
            <Segmented id="documents" value={view} onChange={setView} options={[
              { value: 'papers', label: 'Papers' }, { value: 'dates', label: 'Deadlines' }, { value: 'spending', label: 'Spending' },
            ]} />
            {view === 'papers' && (
              <>
                <div className="relative min-w-48 flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden />
                  <Input type="search" aria-label="Search documents" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
                </div>
                {used.length > 1 && (
                  <select aria-label="Kind" value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory | '')} className={cn(selectClass, 'w-auto')}>
                    <option value="">All kinds</option>{used.map((c) => <option key={c} value={c}>{DOCUMENT_CATEGORIES[c].plural}</option>)}
                  </select>
                )}
              </>
            )}
          </div>

          {view === 'papers' && (found.length === 0
            ? <p className="mt-6 text-sm text-muted-foreground">Nothing matches. Try another word, or press Ctrl K to search inside the text.</p>
            : (
              <ul className="mt-4 divide-y border-y">
                {found.map((d) => {
                  const next = nextDate(d);
                  return (
                    <li key={d.id}>
                      <button type="button" onClick={() => setOpenId(d.id)} className="group grid w-full grid-cols-[1fr_auto] items-center gap-x-6 gap-y-0.5 rounded py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[1fr_9rem_9rem]">
                        <span className="min-w-0">
                          <span className="block truncate text-[15px] font-semibold group-hover:text-primary">{d.title}</span>
                          <span className="block truncate text-sm text-muted-foreground">{DOCUMENT_CATEGORIES[d.category].name}{d.shared && ', shared'}. {d.summary}</span>
                        </span>
                        <span className="text-right text-[15px] font-semibold tabular-nums">{d.amount ? money(Number(d.amount), d.currency) : ''}</span>
                        <span className="col-span-2 text-sm text-muted-foreground sm:col-span-1 sm:text-right">
                          {d.category === 'bill' && d.spent_on ? 'Paid' : next ? (daysUntil(next.date) <= 3 ? <span className="marker font-semibold text-foreground">{whenText(next.date, false)}</span> : whenText(next.date, false)) : ''}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ))}
          {view === 'dates' && (dated.length === 0
            ? <EmptyState className="mt-5" title="No deadlines ahead" description="When a paper has a due or expiry date, it is listed here." />
            : (
              <ol className="mt-4 divide-y border-y">
                {dated.map((d, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => setOpenId(d.doc.id)} className="group flex w-full items-baseline gap-5 rounded py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="w-28 shrink-0 text-sm font-semibold">{daysUntil(d.date) <= 3 ? <span className="marker">{whenText(d.date, false)}</span> : whenText(d.date, false)}</span>
                      <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold group-hover:text-primary">{d.label}</span><span className="block truncate text-sm text-muted-foreground">{d.doc.title}</span></span>
                    </button>
                  </li>
                ))}
              </ol>
            ))}
          {view === 'spending' && <div className="mt-5"><Spending documents={ready} onOpen={setOpenId} /></div>}
        </>
      )}

      <DocumentSheet
        doc={ready.find((d) => d.id === openId) ?? null}
        onClose={() => setOpenId(null)}
        onChange={(doc) => setDocuments((prev) => prev?.map((d) => (d.id === doc.id ? doc : d)) ?? null)}
        onDeleted={(id) => { setOpenId(null); drop(id); }}
      />
    </div>
  );
}
