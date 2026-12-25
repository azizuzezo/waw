'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { money, whenText } from '@/lib/client/dates';
import { download, toCsv } from '@/lib/client/save';
import { SPEND_CATEGORIES, type DocumentRow } from '@/lib/documents/types';

/** What the scanned receipts and paid bills add up to, month by month. */
export function Spending({ documents, onOpen }: { documents: DocumentRow[]; onOpen: (id: string) => void }) {
  const [month, setMonth] = useState(() => new Date().toLocaleDateString('en-CA').slice(0, 7));
  const rows = useMemo(() => documents
    .filter((d) => d.amount && d.spent_on?.startsWith(month))
    .sort((a, b) => b.spent_on!.localeCompare(a.spent_on!)), [documents, month]);
  // Currencies are never added together.
  const currencies = [...new Set(rows.map((r) => r.currency ?? 'IDR'))];
  const shift = (by: number) => {
    const [y, m] = month.split('-').map(Number);
    setMonth(new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7));
  };
  const label = new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const nameOf = (d: DocumentRow) => SPEND_CATEGORIES[d.spend_category ?? 'other'];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => shift(-1)} className="-ml-2.5"><ChevronLeft aria-hidden /></Button>
          <h2 className="min-w-36 text-center text-base font-bold" aria-live="polite">{label}</h2>
          <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => shift(1)}><ChevronRight aria-hidden /></Button>
        </div>
        {rows.length > 0 && (
          <Button variant="outline" size="sm" className="h-9" onClick={() => download(`waw-spending-${month}.csv`, toCsv([
            ['Date', 'What', 'Category', 'Amount', 'Currency'], ...rows.map((r) => [r.spent_on, r.title, nameOf(r), r.amount, r.currency ?? 'IDR']),
          ]), 'text/csv')}><Download aria-hidden /> Download CSV</Button>
        )}
      </div>

      {rows.length === 0 && <EmptyState className="mt-5" title={`No spending in ${label}`} description="Scan a receipt, or mark a bill as paid, and it is added up here." />}
      {currencies.map((currency) => {
        const mine = rows.filter((r) => (r.currency ?? 'IDR') === currency);
        const total = mine.reduce((sum, r) => sum + Number(r.amount), 0);
        const groups = Object.entries(mine.reduce<Record<string, number>>((all, r) => ({ ...all, [nameOf(r)]: (all[nameOf(r)] ?? 0) + Number(r.amount) }), {}))
          .sort(([, a], [, b]) => b - a);
        return (
          <section key={currency} className="mt-6 grid grid-cols-1 gap-x-12 gap-y-6 lg:grid-cols-[17rem_1fr]">
            <div>
              <p className="text-sm text-muted-foreground">Spent, from {mine.length} {mine.length === 1 ? 'paper' : 'papers'}</p>
              <p className="text-3xl font-bold tracking-tight tabular-nums">{money(total, currency)}</p>
              <ul className="mt-5 space-y-3.5">
                {groups.map(([name, sum]) => (
                  <li key={name}>
                    <div className="flex justify-between gap-3 text-sm"><span>{name}</span><span className="font-semibold tabular-nums">{money(sum, currency)}</span></div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(sum / total) * 100}%` }} /></div>
                  </li>
                ))}
              </ul>
            </div>
            <ul className="divide-y self-start border-y">
              {mine.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => onOpen(r.id)} className="flex w-full items-baseline gap-4 rounded py-3 text-left hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="w-24 shrink-0 text-sm text-muted-foreground">{whenText(r.spent_on!, false)}</span>
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{r.title}</span>
                    <span className="shrink-0 text-[15px] font-semibold tabular-nums">{money(Number(r.amount), currency)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
