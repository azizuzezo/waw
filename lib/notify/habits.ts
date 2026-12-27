import 'server-only';
import { sql } from '@/lib/db/admin';
import { habitState, type Habit } from '@/lib/habits';
import { wake } from './reminders';
import { localDate, nextLocalTime } from './settings';

export const isClock = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** One person's habits with the last 400 days of ticks. The reminder is the only place its time is kept. */
export async function listHabits(userId: string, workspaceId: string, timezone: string): Promise<Habit[]> {
  const rows = await sql`
    SELECT h.id, h.title, h.small, h.per_week, h.started_on::text, h.archived_at, h.resolution_id,
      (SELECT to_char(r.remind_at AT TIME ZONE ${timezone}, 'HH24:MI') FROM reminders r WHERE r.habit_id = h.id AND r.status = 'scheduled') AS reminder_time,
      COALESCE((SELECT json_agg(c.day::text ORDER BY c.day) FROM habit_checks c WHERE c.habit_id = h.id AND c.day > current_date - 400), '[]') AS checks
    FROM habits h WHERE h.user_id = ${userId} AND h.workspace_id = ${workspaceId}
    ORDER BY h.created_at LIMIT 100`;
  return rows as Habit[];
}

export interface HabitInput { title: string; small?: string | null; perWeek: number; reminderTime?: string | null; resolutionId?: string | null }

/** Creates a habit, or changes the one with `id`. Callers have checked the membership. Null if it is not theirs. */
export async function saveHabit(who: { userId: string; workspaceId: string; timezone: string }, h: HabitInput, id?: string): Promise<string | null> {
  const small = h.small?.trim().slice(0, 200) || null;
  const [row] = id
    ? await sql`
        UPDATE habits SET title = ${h.title}, small = ${small}, per_week = ${h.perWeek}
        WHERE id = ${id} AND user_id = ${who.userId} AND workspace_id = ${who.workspaceId} RETURNING id`
    : await sql`
        INSERT INTO habits (user_id, workspace_id, title, small, per_week, started_on, resolution_id)
        VALUES (${who.userId}, ${who.workspaceId}, ${h.title}, ${small}, ${h.perWeek}, ${localDate(new Date(), who.timezone)}, ${h.resolutionId ?? null}) RETURNING id`;
  if (!row) return null;
  if (!h.reminderTime) await sql`DELETE FROM reminders WHERE habit_id = ${row.id}`;
  else {
    const at = nextLocalTime(h.reminderTime, who.timezone);
    await sql`
      INSERT INTO reminders (user_id, workspace_id, title, remind_at, repeat, habit_id)
      VALUES (${who.userId}, ${who.workspaceId}, ${h.title}, ${at}, 'daily', ${row.id})
      ON CONFLICT (habit_id) DO UPDATE SET title = EXCLUDED.title, remind_at = EXCLUDED.remind_at, repeat = 'daily', status = 'scheduled'`;
    await wake(at);
  }
  return row.id;
}

/** Ticks or unticks one day. */
export async function checkHabit(userId: string, workspaceId: string, id: string, day: string, done: boolean): Promise<{ title: string } | null> {
  const [habit] = await sql`SELECT title FROM habits WHERE id = ${id} AND user_id = ${userId} AND workspace_id = ${workspaceId}`;
  if (!habit) return null;
  if (done) await sql`INSERT INTO habit_checks (habit_id, user_id, day) VALUES (${id}, ${userId}, ${day}) ON CONFLICT DO NOTHING`;
  else await sql`DELETE FROM habit_checks WHERE habit_id = ${id} AND day = ${day}`;
  return habit as { title: string };
}

/** What the reminder says today, or null when there is nothing left to nudge about. */
export async function habitNudge(id: string, timezone: string): Promise<string | null> {
  const [habit] = await sql`
    SELECT per_week, small, started_on::text,
      COALESCE((SELECT json_agg(day::text) FROM habit_checks WHERE habit_id = ${id} AND day > current_date - 400), '[]') AS checks
    FROM habits WHERE id = ${id} AND archived_at IS NULL`;
  if (!habit) return null;
  const state = habitState(habit as Habit, localDate(new Date(), timezone));
  if (state.settled) return null;
  if (state.slipped) {
    return `It has been ${state.gap} days. Five minutes is enough to start again${habit.small ? `: ${habit.small}` : '.'}`;
  }
  if (habit.per_week < 7) return `${state.thisWeek} of ${habit.per_week} this week.`;
  return state.streak > 1 ? `${state.streak} days in a row so far.` : '';
}
