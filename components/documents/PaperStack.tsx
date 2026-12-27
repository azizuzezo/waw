import Link from 'next/link';
import { daysUntil, money, whenText } from '@/lib/client/dates';
import { DOCUMENT_CATEGORIES, type DocumentCategory, type DocumentDate } from '@/lib/documents/types';
import { cn } from '@/lib/utils';
import { useLocaleTag } from '@/lib/i18n/locale-context';

export interface Paper {
  id: string; title: string; category: DocumentCategory; amount: number | null; currency: string | null; spent_on: string | null; spend_category?: string | null; dates: DocumentDate[];
}

/** The next date on a paper that still matters. Paid bills have none. */
export const nextDate = (d: Pick<Paper, 'dates' | 'category' | 'spent_on'>) =>
  (d.category === 'bill' && d.spent_on ? [] : d.dates.filter((x) => daysUntil(x.date) >= 0)).sort((a, b) => a.date.localeCompare(b.date))[0];

/** "Today" or "22 Jan": a paper is too narrow for the weekday. */
const paperDate = (day: string) => whenText(day, false).replace(/^\w{3},? (?=\d)/, '');

const TILT = ['-rotate-[5deg] translate-y-4', 'rotate-3', '-rotate-2 translate-y-3'];
const PAPER = ['bg-[#FFF8E7]', 'bg-white', 'bg-[#EAF7F1]'];

/** Lines that stand in for the text on a sheet of paper. */
export function Lines({ widths = [92, 70, 84, 48] }: { widths?: number[] }) {
  return <span aria-hidden className="grid gap-[7px]">{widths.map((w, i) => <span key={i} className="h-[5px] rounded-full bg-current opacity-[0.14]" style={{ width: `${w}%` }} />)}</span>;
}

/** Up to three papers, lying on the desk. The date that comes first is marked. */
export function PaperStack({ papers, base }: { papers: Paper[]; base: string }) {
  useLocaleTag();
  const dated = papers.map(nextDate);
  const soonest = dated.reduce((best, d, i) => (d && (best < 0 || d.date < dated[best]!.date) ? i : best), -1);
  return (
    <ul className="flex justify-center gap-2 sm:gap-3">
      {papers.map((p, i) => {
        const next = dated[i];
        return (
          <li key={p.id} className={cn('min-w-0 max-w-44 flex-1 transition-transform duration-300 hover:z-10 hover:-translate-y-1 hover:rotate-0', papers.length > 1 && TILT[i], i === soonest && 'z-[1]')}>
            <Link
              href={`${base}/documents?open=${p.id}`}
              className={cn('flex h-[14.25rem] flex-col rounded-2xl p-3 text-[#10213F] shadow-[0_14px_30px_-14px_rgb(16_33_63/0.4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-3.5', PAPER[i])}
            >
              <span className="line-clamp-2 break-words text-[15px] font-semibold leading-tight">{p.title}</span>
              <span className="mb-3 mt-0.5 truncate text-xs text-[#445775]">{p.amount ? money(Number(p.amount), p.currency) : DOCUMENT_CATEGORIES[p.category].name}</span>
              <Lines />
              {next && (
                <span className={cn('mt-auto rounded-xl px-2.5 py-2 leading-tight', i === soonest ? 'bg-[#FFC44D]' : 'bg-[#10213F]/[0.07]')}>
                  <span className="block truncate text-[11px]">{next.label}</span>
                  <span className="block truncate text-[15px] font-semibold">{paperDate(next.date)}</span>
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
