'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import { DocumentSheet } from '@/components/documents/DocumentSheet';
import { Lines, nextDate } from '@/components/documents/PaperStack';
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
import { daysUntil, money, whenInText, whenText } from '@/lib/client/dates';
import { DOCUMENT_CATEGORIES, type DocumentCategory, type DocumentRow } from '@/lib/documents/types';
import { useDocuments } from '@/lib/hooks/useDocuments';
import { useWorkspaceRole } from '@/lib/hooks/useWorkspaceRole';
import { cn } from '@/lib/utils';
import { useLocaleTag } from '@/lib/i18n/locale-context';
import { translateNow } from '@/lib/i18n/runtime';

type View = 'papers' | 'dates' | 'spending';

export default function DocumentsPage() {
  useLocaleTag();
  const { documents, setDocuments, failed, reload } = useDocuments();
  const { canEdit } = useWorkspaceRole();
  const params = useSearchParams();
  const [openId, setOpenId] = useState<string | null>(() => params.get('open'));
  const [view, setView] = useState<View>(() => (params.get('view') === 'spending' ? 'spending' : 'papers'));
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<DocumentCategory | ''>('');
  const [showCancelled, setShowCancelled] = useState(false);

  const ready = useMemo(() => (documents ?? []).filter((d) => d.status === 'ready' && (showCancelled || !d.cancelled_at)), [documents, showCancelled]);
  const pending = (documents ?? []).filter((d) => d.status !== 'ready' && !d.cancelled_at);
  const hasCancelled = (documents ?? []).some((d) => d.status === 'ready' && d.cancelled_at);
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
    <div className="pb-3">
      <PageHeader title="Documents" description="Private to you, unless you share one." />
      {canEdit && <ScanBox onAdded={(doc) => setDocuments((prev) => [doc, ...(prev ?? []).filter((d) => d.id !== doc.id)])} />}

      {pending.length > 0 && (
        <ul className="mt-3 divide-y rounded-3xl border-2 border-border px-5 sm:mt-4">
          {pending.map((d) => (
            <li key={d.id} className="flex min-h-16 items-center gap-3 py-2 text-[15px]">
              {d.status === 'reading'
                ? <><Spinner className="text-primary" /><span className="min-w-0 flex-1 truncate"><span className="font-semibold">{d.file_name}</span> <span className="text-muted-foreground">is being read, usually about 10 seconds</span></span></>
                : <><span className="min-w-0 flex-1"><span className="font-semibold">{d.file_name}</span> <span className="text-muted-foreground">could not be read. Try a sharper photo with more light.</span></span><Button size="sm" variant="ghost" onClick={() => dismiss(d.id)}>Remove</Button></>}
            </li>
          ))}
        </ul>
      )}

      {failed && !documents && <p role="alert" className="mt-6 rounded-3xl bg-muted p-6">Your documents could not be loaded. <button type="button" onClick={reload} className="font-semibold text-primary hover:underline">Try again</button></p>}
      {!documents && !failed && <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="aspect-[4/5] rounded-3xl" />)}</div>}

      {documents && ready.length === 0 && pending.length === 0 && (
        <EmptyState className="mt-3 sm:mt-4" title="No papers yet" description="Good ones to start with: the bill due next, your lease, your passport, and today's receipts." />
      )}

      {ready.length > 0 && (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-2.5 sm:mt-8">
            <Segmented id="documents" value={view} onChange={setView} options={[
              { value: 'papers', label: 'Papers' }, { value: 'dates', label: 'Deadlines' }, { value: 'spending', label: 'Spending' },
            ]} />
            {view === 'papers' && (
              <>
                <div className="relative min-w-48 flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden />
                  <Input type="search" aria-label="Search documents" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-10" />
                </div>
                {used.length > 1 && (
                  <select aria-label="Kind" value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory | '')} className={cn(selectClass, 'w-auto')}>
                    <option value="">All kinds</option>{used.map((c) => <option key={c} value={c}>{DOCUMENT_CATEGORIES[c].plural}</option>)}
                  </select>
                )}
                {hasCancelled && (
                  <label className="flex w-fit items-center gap-2 text-sm text-muted-foreground">
                    <input type="checkbox" className="h-4 w-4 accent-primary" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} /> Show cancelled
                  </label>
                )}
              </>
            )}
          </div>

          {view === 'papers' && (found.length === 0
            ? <p className="mt-6 text-sm text-muted-foreground">Nothing matches. Try another word, or press Ctrl K to search inside the text.</p>
            : (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {found.map((d, i) => {
                  const next = nextDate(d);
                  const soon = next && daysUntil(next.date) <= 7;
                  const spent = d.category === 'receipt' || !!d.spent_on;
                  return (
                    <li key={d.id} className="rise" style={{ '--i': Math.min(i, 10) } as React.CSSProperties}>
                      <button
                        type="button" onClick={() => setOpenId(d.id)}
                        className={cn('flex aspect-[4/5] w-full flex-col overflow-hidden rounded-3xl p-4 text-left transition-transform duration-200 hover:-translate-y-1 hover:-rotate-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:p-5', soon ? 'tone-coral' : spent ? 'tone-mint' : 'tone-fog')}
                      >
                        <span className="text-sm font-semibold text-muted-foreground">{DOCUMENT_CATEGORIES[d.category].name}{d.shared && ', shared'}{d.cancelled_at && <span className="ml-1.5 text-destructive">Cancelled</span>}</span>
                        <span className="mt-1 line-clamp-3 break-words text-lg font-semibold leading-[1.12] tracking-[-0.035em] sm:text-[1.375rem]">{d.title}</span>
                        <span className="mt-4 block w-full"><Lines widths={[88, 64, 78]} /></span>
                        <span className="mt-auto block w-full pt-3">
                          {d.amount && <span className="block truncate text-lg font-semibold tabular-nums tracking-[-0.03em] sm:text-xl">{money(Number(d.amount), d.currency)}</span>}
                          <span className="block text-sm font-semibold leading-tight">
                            {d.category === 'bill' && d.spent_on ? 'Paid' : next ? `${translateNow(next.label)}, ${whenInText(next.date, false)}` : d.spent_on ? whenText(d.spent_on, false) : 'No date on it'}
                          </span>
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
              <ol className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                {dated.map((d, i) => {
                  const days = daysUntil(d.date);
                  return (
                    <li key={i} className="rise" style={{ '--i': Math.min(i, 8) } as React.CSSProperties}>
                      <button type="button" onClick={() => setOpenId(d.doc.id)} className={cn('flex min-h-64 w-full flex-col rounded-3xl p-5 text-left transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:rounded-4xl sm:p-7', days <= 7 ? 'tone-coral' : days <= 30 ? 'tone-sun' : 'tone-fog')}>
                        <span className="display text-[6rem] leading-[0.85] tabular-nums tracking-[-0.07em]">{days}</span>
                        <span className="mt-2 text-lg font-semibold tracking-[-0.02em]">{days === 1 ? 'day left' : 'days left'}</span>
                        <span className="mt-auto pt-6 text-xl font-semibold leading-tight tracking-[-0.03em]">{d.label}</span>
                        <span className="mt-1 line-clamp-2 text-[15px] text-muted-foreground">{d.doc.title}, {whenInText(d.date, false)}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            ))}
          {view === 'spending' && <div className="mt-4"><Spending documents={ready.filter((d) => !d.cancelled_at)} onOpen={setOpenId} /></div>}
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
