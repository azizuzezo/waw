/** Habit arithmetic, shared by the pages, Ask Waw and the reminder sender. Days are "YYYY-MM-DD". */

export interface HabitDays {
  /** How many days a week; 7 is every day. */
  per_week: number;
  started_on: string;
  /** Days it was done, in any order. */
  checks: string[];
}

export interface Habit extends HabitDays {
  id: string;
  title: string;
  /** The version that takes five minutes. */
  small: string | null;
  /** "HH:MM" of its daily reminder, or null without one. */
  reminder_time: string | null;
  archived_at: string | null;
  /** The New Year resolution it belongs to, if any. */
  resolution_id?: string | null;
}

export interface HabitState {
  done: boolean;
  /** Nothing left to do today: ticked, or this week's target is reached. */
  settled: boolean;
  /** Times done this week, Monday to Sunday. */
  thisWeek: number;
  /** Days in a row for a daily habit, otherwise weeks in a row that reached the target. */
  streak: number;
  unit: 'day' | 'week';
  /** Days since it was last done, or since it was started. */
  gap: number;
  /** It has slipped: time to offer five minutes instead of a broken streak. */
  slipped: boolean;
}

const DAY = 864e5;
const num = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY);
const text = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
export const plusDays = (day: string, by: number) => text(num(day) + by);
/** A day that exists: 31 February does not. */
export const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(num(v)) && text(num(v)) === v;
/** Day 0 was a Thursday, so Mondays are at 4, 11, 18... */
const weekOf = (n: number) => Math.floor((n - 4) / 7);

export function habitState({ per_week, started_on, checks }: HabitDays, today: string): HabitState {
  const now = num(today);
  const days = new Set(checks.map(num).filter((n) => n <= now));
  const weeks = new Map<number, number>();
  days.forEach((n) => weeks.set(weekOf(n), (weeks.get(weekOf(n)) ?? 0) + 1));
  const thisWeek = weeks.get(weekOf(now)) ?? 0;
  const daily = per_week === 7;

  // Today, or this week, never breaks a streak before it is over.
  let streak = 0;
  if (daily) for (let n = days.has(now) ? now : now - 1; days.has(n); n--) streak++;
  else for (let w = thisWeek >= per_week ? weekOf(now) : weekOf(now) - 1; (weeks.get(w) ?? 0) >= per_week; w--) streak++;

  const last = days.size ? Math.max(...days) : Math.min(num(started_on), now);
  const gap = now - last;
  return { done: days.has(now), settled: days.has(now) || (!daily && thisWeek >= per_week), thisWeek, streak, unit: daily ? 'day' : 'week', gap, slipped: gap >= (daily ? 3 : 8) };
}

export const streakText = ({ streak, unit }: HabitState) => `${streak} ${unit}${streak === 1 ? '' : 's'} in a row`;
export const targetText = (perWeek: number) => (perWeek === 7 ? 'Every day' : perWeek === 1 ? 'Once a week' : `${perWeek} times a week`);

/** All days of "YYYY-MM". */
export function daysOfMonth(month: string): string[] {
  const [y, m] = month.split('-').map(Number);
  return Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
}

/** Share of the target reached in a month, 0 to 1, counting from its start and only up to today. Null if it does not apply yet. */
export function monthShare({ per_week, started_on, checks }: HabitDays, month: string, today: string): number | null {
  const all = daysOfMonth(month).filter((d) => d <= today);
  const did = checks.filter((d) => all.includes(d));
  // Ticking an earlier day by hand moves the start back.
  const first = [started_on, ...did].sort()[0];
  const counted = all.filter((d) => d >= first).length;
  if (!counted) return null;
  return Math.min(1, did.length / Math.max(1, Math.round((counted * per_week) / 7)));
}
