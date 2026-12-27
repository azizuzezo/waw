'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, SlidersHorizontal } from 'lucide-react';
import { BudgetDialog } from '@/components/documents/BudgetDialog';
import { Block } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { monthOf, monthRange, shiftMonth, type Budget } from '@/lib/budgets';
import { api, today } from '@/lib/client/api';
import { money, whenText } from '@/lib/client/dates';
import { download, toCsv } from '@/lib/client/save';
import { SPEND_CATEGORIES, type DocumentRow } from '@/lib/documents/types';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { currentLocaleTag } from '@/lib/i18n/runtime';
import { cn } from '@/lib/utils';
import { useLocaleTag } from '@/lib/i18n/locale-context';

const dayText = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(currentLocaleTag(), { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** What the scanned receipts and paid bills add up to, month by month. */
export function Spending({ documents, onOpen }: { documents: DocumentRow[]; onOpen: (id: string) => void }) {
  useLocaleTag();
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const [{ budgets, startDay }, setLimits] = useState<{ budgets: Budget[]; startDay: number }>({ budgets: [], startDay: 1 });
  const [editing, setEditing] = useState(false);
  // Months away from the current one, so a new first day keeps the place.
  const [away, setAway] = useState(0);
  const month = shiftMonth(monthOf(today(), startDay), away);
  const { from, to } = monthRange(month, startDay);

  const load = useCallback(() => {
    if (workspaceId) api<{ budgets: Budget[]; startDay: number }>(`/api/budgets?workspaceId=${workspaceId}`).then(setLimits, () => {});
  }, [workspaceId]);
  useEffect(load, [load]);

  const rows = useMemo(() => documents
    .filter((d) => d.amount && d.spent_on && d.spent_on >= from && d.spent_on <= to)
    .sort((a, b) => b.spent_on!.localeCompare(a.spent_on!)), [documents, from, to]);
  // Currencies are never added together.
  const currencies = [...new Set([...rows.map((r) => r.currency ?? 'IDR'), ...budgets.map((b) => b.currency)])];
  const label = startDay > 1 ? `${dayText(from)} to ${dayText(to)}`
    : new Date(`${from}T00:00:00Z`).toLocaleDateString(currentLocaleTag(), { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const nameOf = (d: DocumentRow) => SPEND_CATEGORIES[d.spend_category ?? 'other'];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="icon" aria-label="Previous month" onClick={() => setAway(away - 1)}><ChevronLeft aria-hidden /></Button>
          <h2 className="min-w-44 px-2 text-center text-xl font-semibold tracking-[-0.03em]" aria-live="polite">{label}</h2>
          <Button variant="secondary" size="icon" aria-label="Next month" onClick={() => setAway(away + 1)}><ChevronRight aria-hidden /></Button>
        </div>
        <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setEditing(true)}><SlidersHorizontal aria-hidden /> {budgets.length ? 'Change limits' : 'Set limits'}</Button>
        {rows.length > 0 && (
          <Button variant="secondary" onClick={() => download(`waw-spending-${month}.csv`, toCsv([
            ['Date', 'What', 'Category', 'Amount', 'Currency'], ...rows.map((r) => [r.spent_on, r.title, nameOf(r), r.amount, r.currency ?? 'IDR']),
          ]), 'text/csv')}><Download aria-hidden /> Download CSV</Button>
        )}
        </div>
      </div>

      {currencies.length === 0 && <EmptyState className="mt-4" title={`No spending in ${label}`} description="Scan a receipt, or mark a bill as paid, and it is added up here." />}
      {currencies.map((currency) => {
        const mine = rows.filter((r) => (r.currency ?? 'IDR') === currency);
        const total = mine.reduce((sum, r) => sum + Number(r.amount), 0);
        const limits = budgets.filter((b) => b.currency === currency);
        const limit = limits.reduce((sum, b) => sum + b.amount, 0);
        const groups = Object.entries(SPEND_CATEGORIES).map(([key, name]) => ({
          name, sum: mine.filter((r) => (r.spend_category ?? 'other') === key).reduce((sum, r) => sum + Number(r.amount), 0),
          limit: limits.find((b) => b.category === key)?.amount,
        })).filter((g) => g.sum || g.limit).sort((a, b) => b.sum - a.sum);
        const limited = groups.filter((g) => g.limit).reduce((sum, g) => sum + g.sum, 0);
        return (
          <section key={currency} className="mt-4 grid grid-cols-1 items-start gap-3 sm:gap-4 lg:grid-cols-[1fr_1.2fr]">
            <Block tone="mint" as="div" order={0}>
              <p className="font-semibold">Spent, from {mine.length} {mine.length === 1 ? 'paper' : 'papers'}</p>
              <p className="display mt-4 break-words text-5xl tabular-nums xl:text-[4rem]">{money(total, currency)}</p>
              {limit > 0 && <p className="mt-3 text-[17px] font-semibold">{limited > limit ? `${money(limited - limit, currency)} over your limits` : `${money(limit - limited, currency)} left within your limits`}</p>}
              <ul className="mt-9 space-y-4">
                {groups.map((g, i) => {
                  const over = !!g.limit && g.sum > g.limit;
                  // With a limit the bar fills up to it; without one it compares the groups.
                  const share = Math.min(1, g.sum / (g.limit ?? groups[0].sum));
                  return (
                    <li key={g.name}>
                      <div className="flex flex-wrap justify-between gap-x-3 text-[15px] font-semibold"><span>{g.name}</span><span className="tabular-nums">{money(g.sum, currency)}{g.limit && <span className="font-medium text-muted-foreground"> of {money(g.limit, currency)}</span>}</span></div>
                      <div className={cn('mt-1.5 h-5 rounded-lg', g.limit && 'bg-background')}>{g.sum > 0 && <div className="h-full min-w-2 rounded-lg" style={{ width: `${share * 100}%`, background: over ? 'var(--destructive)' : g.limit || i === 0 ? 'var(--foreground)' : 'var(--shape)' }} />}</div>
                      {over && <p className="mt-1 text-sm font-semibold text-destructive">{money(g.sum - g.limit!, currency)} over</p>}
                    </li>
                  );
                })}
              </ul>
            </Block>
            <Block tone="fog" as="div" order={1} className="py-3 sm:py-4">
              {mine.length === 0 && <p className="py-3.5 text-muted-foreground">Nothing spent yet. Scan a receipt, or mark a bill as paid, and it is added up here.</p>}
              <ul className="divide-y divide-border">
                {mine.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => onOpen(r.id)} className="group flex w-full items-baseline gap-4 rounded-lg py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="w-[5.5rem] shrink-0 text-sm text-muted-foreground">{whenText(r.spent_on!, false)}</span>
                      <span className="min-w-0 flex-1 truncate text-[17px] font-semibold decoration-2 underline-offset-4 group-hover:underline">{r.title}</span>
                      <span className="shrink-0 text-[17px] font-semibold tabular-nums">{money(Number(r.amount), currency)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Block>
          </section>
        );
      })}
      <BudgetDialog open={editing} onClose={() => setEditing(false)} onSaved={load} budgets={budgets} startDay={startDay} currencies={[...new Set([...currencies, 'IDR', 'INR', 'USD'])]} />
    </div>
  );
}
