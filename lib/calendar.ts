import type { CalendarEvent } from '@/types';

const DAY = 864e5;

/** The days on which an event falls inside a range, repeats included. */
export function occurrencesInRange(ev: CalendarEvent, from: Date, to: Date): Date[] {
  const first = new Date(ev.start_at);
  if (ev.recurrence === 'none') return first >= from && first <= to ? [first] : [];
  const until = ev.recurrence_until ? new Date(`${ev.recurrence_until}T23:59:59`) : to;
  const end = until < to ? until : to;
  const out: Date[] = [];
  const step = ev.recurrence === 'weekly' ? 7 : 1;
  // Start near the range instead of walking through years of repeats.
  let n = ev.recurrence === 'monthly' ? 0 : Math.max(0, Math.floor((from.getTime() - first.getTime()) / (DAY * step)) - 1);
  for (let i = 0; i < 400; i++, n++) {
    const at = new Date(first);
    if (ev.recurrence === 'monthly') {
      at.setMonth(first.getMonth() + n);
      if (at.getDate() !== first.getDate()) continue; // no 31st this month
    } else at.setDate(first.getDate() + n * step);
    if (at > end) break;
    if (at >= from) out.push(at);
  }
  return out;
}

/** Indonesian public holidays, from the joint ministerial decree. */
export const HOLIDAYS: Record<string, string> = {
  '2026-01-01': "New Year's Day", '2026-01-16': "Isra and Mi'raj", '2026-02-17': 'Chinese New Year', '2026-03-19': 'Nyepi',
  '2026-03-21': 'Eid al-Fitr', '2026-03-22': 'Eid al-Fitr', '2026-04-03': 'Good Friday', '2026-04-05': 'Easter Sunday',
  '2026-05-01': 'Labour Day', '2026-05-14': 'Ascension Day', '2026-05-27': 'Eid al-Adha', '2026-05-31': 'Vesak Day',
  '2026-06-01': 'Pancasila Day', '2026-06-16': 'Islamic New Year', '2026-08-17': 'Independence Day',
  '2026-08-25': "Prophet's Birthday", '2026-12-25': 'Christmas Day',
};
