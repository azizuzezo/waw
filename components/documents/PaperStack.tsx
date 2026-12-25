import Link from 'next/link';
import { daysUntil, money, whenText } from '@/lib/client/dates';
import { DOCUMENT_CATEGORIES, type DocumentCategory, type DocumentDate } from '@/lib/documents/types';
import { cn } from '@/lib/utils';

export interface Paper {
  id: string; title: string; category: DocumentCategory; amount: number | null; currency: string | null; spent_on: string | null; dates: DocumentDate[];
}

/** The next date on a paper that still matters. Paid bills have none. */
export const nextDate = (d: Pick<Paper, 'dates' | 'category' | 'spent_on'>) =>
  (d.category === 'bill' && d.spent_on ? [] : d.dates.filter((x) => daysUntil(x.date) >= 0)).sort((a, b) => a.date.localeCompare(b.date))[0];

const TILT = ['-rotate-6 translate-y-5', 'rotate-3', '-rotate-2 translate-y-7'];

/** Lines that stand in for the text on a sheet of paper. */
export function Lines({ widths = [92, 70, 84, 48] }: { widths?: number[] }) {
  return <span aria-hidden className="grid gap-[7px]">{widths.map((w, i) => <span key={i} className="h-[5px] rounded-full bg-current opacity-[0.14]" style={{ width: `${w}%` }} />)}</span>;
}

/** Up to three papers, lying on the desk. The one that is due next is yellow. */
export function PaperStack({ papers, base }: { papers: Paper[]; base: string }) {
  const dated = papers.map(nextDate);
  const soonest = dated.reduce((best, d, i) => (d && (best < 0 || d.date < dated[best]!.date) ? i : best), -1);
  return (
    <ul className="flex justify-center">
      {papers.map((p, i) => {
        const next = dated[i];
        return (
          <li key={p.id} className={cn('w-[36%] shrink-0 transition-transform duration-300 hover:z-10 hover:-translate-y-1 hover:rotate-0', i > 0 && '-ml-[2%]', papers.length > 1 && TILT[i], i === soonest && 'z-[1]')}>
            <Link
              href={`${base}/documents?open=${p.id}`}
              className={cn('flex aspect-[5/8] flex-col rounded-2xl p-3.5 text-[#0E1116] shadow-[0_12px_28px_-16px_rgb(0_0_0/0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-4', i === soonest ? 'bg-[#FFD23F]' : 'bg-white')}
            >
              <span className="line-clamp-2 break-words text-[15px] font-extrabold leading-[1.15] tracking-[-0.03em]">{p.title}</span>
              <span className="mb-3 mt-1.5 text-[13px] font-semibold leading-tight">
                {p.amount ? <span className="block tabular-nums">{money(Number(p.amount), p.currency)}</span> : null}
                {next ? whenText(next.date, false) : DOCUMENT_CATEGORIES[p.category].name}
              </span>
              <Lines widths={[92, 70, 84, 48, 76, 60]} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
