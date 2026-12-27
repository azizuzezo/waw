import 'server-only';
import { decide, extractJson } from '@/lib/ai/sarvam';
import { sql } from '@/lib/db/admin';
import { habitState, type Habit } from '@/lib/habits';
import { listHabits, saveHabit } from '@/lib/notify/habits';
import { createReminder } from '@/lib/notify/reminders';
import { addDays, localDate, localTime, zonedTime } from '@/lib/notify/settings';

export type { Resolution } from './resolutions-types';
import type { Resolution } from './resolutions-types';

export interface ResolutionInput {
  title: string;
  why?: string | null;
  checkInDay?: number;
  checkInTime?: string;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The next time a clock in that zone shows `time` on weekday `day` (0 is Sunday). */
export function nextWeekdayTime(day: number, time: string, timezone: string, now = new Date()): Date {
  const today = localDate(now, timezone);
  const todayDay = new Date(`${today}T00:00:00Z`).getUTCDay();
  let ahead = (day - todayDay + 7) % 7;
  let at = zonedTime(`${addDays(today, ahead)}T${time}`, timezone);
  if (at <= now) {
    ahead += 7;
    at = zonedTime(`${addDays(today, ahead)}T${time}`, timezone);
  }
  return at;
}

/** One person's resolutions with their habits and the next check-in. */
export async function listResolutions(userId: string, workspaceId: string, timezone: string): Promise<Resolution[]> {
  const [rows, habits, reminders] = await Promise.all([
    sql`SELECT id, title, why, intro, first_step, check_in_question, check_in_day, check_in_time, started_on::text, archived_at
        FROM resolutions WHERE user_id = ${userId} AND workspace_id = ${workspaceId}
        ORDER BY archived_at NULLS FIRST, created_at DESC LIMIT 20`,
    listHabits(userId, workspaceId, timezone),
    sql`SELECT resolution_id, remind_at FROM reminders
        WHERE user_id = ${userId} AND workspace_id = ${workspaceId} AND resolution_id IS NOT NULL AND status = 'scheduled'`,
  ]);
  const next = new Map<string, string>();
  for (const r of reminders) next.set(r.resolution_id as string, localTime(r.remind_at, timezone));
  return (rows as Omit<Resolution, 'habits' | 'check_in_at'>[]).map((r) => ({
    ...r,
    habits: habits.filter((h) => h.resolution_id === r.id),
    check_in_at: r.archived_at ? null : next.get(r.id) ?? null,
  }));
}

const PLAN_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['intro', 'first_step', 'habits', 'check_in'],
  properties: {
    intro: { type: 'string', description: 'One sentence that makes the resolution feel doable.' },
    first_step: { type: 'string', description: 'A first step that takes five minutes or less, starting with a verb.' },
    habits: {
      type: 'array', minItems: 2, maxItems: 4,
      items: {
        type: 'object', additionalProperties: false, required: ['title', 'small', 'per_week', 'reminder_time'],
        properties: {
          title: { type: 'string', description: 'Short habit name, starts with a verb, under 60 characters.' },
          small: { type: 'string', description: 'A five-minute version for bad days.' },
          per_week: { type: 'integer', description: 'How many days a week, 1 to 7.' },
          reminder_time: { type: ['string', 'null'], description: 'HH:MM local time for a daily nudge, or null.' },
        },
      },
    },
    check_in: { type: 'string', description: 'A short weekly check-in question.' },
  },
};

const PLAN_SYSTEM = [
  'You turn a New Year resolution into a weekly plan for Waw, a to-do helper.',
  'Give 2 to 4 small habits that together move the resolution forward. Each habit starts with a verb, fits a bad day through its five-minute version, and has a realistic number of days a week.',
  'Give one first step that takes five minutes or less and can be done today.',
  'Give one short weekly check-in question that asks how it went, without scolding.',
  'Write in the language of the resolution. Plain words, no hype, no em dashes, no emoji.',
].join('\n');

/** Turns a resolution into habits, a first task and a weekly check-in. */
export async function createResolution(
  who: { userId: string; workspaceId: string; timezone: string },
  input: ResolutionInput,
): Promise<Resolution> {
  const title = input.title.trim().slice(0, 120);
  const why = input.why?.trim().slice(0, 300) || null;
  const checkInDay = Number.isInteger(input.checkInDay) && input.checkInDay! >= 0 && input.checkInDay! <= 6 ? input.checkInDay! : 1;
  const checkInTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(input.checkInTime ?? '') ? input.checkInTime! : '09:00';
  const today = localDate(new Date(), who.timezone);
  const weekday = new Date(`${today}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });

  const plan = await extractJson<{
    intro: string; first_step: string;
    habits: { title: string; small: string; per_week: number; reminder_time: string | null }[];
    check_in: string;
  }>(PLAN_SYSTEM, `Resolution: ${title}\nWhy: ${why ?? '(not given)'}\nToday is ${weekday} ${today}.`, PLAN_SCHEMA);

  // Sarvam Prism picks the habit that is easiest to start today, so the plan opens with it.
  let habits = plan.habits.filter((h) => h.title.trim()).slice(0, 4);
  if (habits.length > 1) {
    try {
      const pick = await decide(
        { resolution: title, habits: habits.map((h) => h.title) },
        { first: { type: 'choice', instructions: 'Which habit is the easiest to start today for someone who tends to put things off?', criteria: Object.fromEntries(habits.map((h, i) => [`h${i}`, h.title])) } },
      );
      const chosen = pick.choice('first');
      const index = chosen ? Number(chosen.slice(1)) : -1;
      if (index > 0 && index < habits.length) habits = [habits[index], ...habits.filter((_, i) => i !== index)];
    } catch (error) {
      console.error('[resolutions] prism', error);
    }
  }

  const [row] = await sql`
    INSERT INTO resolutions (user_id, workspace_id, title, why, intro, first_step, check_in_question, check_in_day, check_in_time, started_on)
    VALUES (${who.userId}, ${who.workspaceId}, ${title}, ${why}, ${plan.intro.trim().slice(0, 400)}, ${plan.first_step.trim().slice(0, 300)},
      ${plan.check_in.trim().slice(0, 200)}, ${checkInDay}, ${checkInTime}, ${today})
    RETURNING id`;
  const id = row.id as string;

  for (const h of habits) {
    await saveHabit(who, {
      title: h.title.trim().slice(0, 120),
      small: h.small?.trim().slice(0, 200) || null,
      perWeek: Math.min(7, Math.max(1, Math.round(h.per_week || 3))),
      reminderTime: h.reminder_time && /^([01]\d|2[0-3]):[0-5]\d$/.test(h.reminder_time) ? h.reminder_time : null,
      resolutionId: id,
    });
  }

  // The first step becomes a task for today, in the first project (or a new General one).
  let [project] = await sql`SELECT id FROM projects WHERE workspace_id = ${who.workspaceId} AND status = 'active' ORDER BY created_at LIMIT 1`;
  if (!project) [project] = await sql`INSERT INTO projects (workspace_id, name, created_by) VALUES (${who.workspaceId}, 'General', ${who.userId}) RETURNING id`;
  await sql`
    INSERT INTO tasks (workspace_id, project_id, title, description_text, priority, due_date, assignee_id, created_by, status)
    VALUES (${who.workspaceId}, ${project.id}, ${plan.first_step.trim().slice(0, 200)}, ${`First step for your resolution: ${title}`},
      'high', ${today}, ${who.userId}, ${who.userId},
      COALESCE((SELECT key FROM task_statuses WHERE workspace_id = ${who.workspaceId} AND NOT is_done ORDER BY key <> 'todo', position LIMIT 1), 'todo'))`;

  const at = nextWeekdayTime(checkInDay, checkInTime, who.timezone);
  await createReminder({
    userId: who.userId, workspaceId: who.workspaceId,
    title: plan.check_in.trim().slice(0, 200) || `How is "${title}" going?`,
    note: `Your resolution: ${title}. Open Waw to tick this week's habits or tell Waw how it went.`,
    at, repeat: 'weekly', resolutionId: id,
  });

  const all = await listResolutions(who.userId, who.workspaceId, who.timezone);
  return all.find((r) => r.id === id)!;
}

/** Stops a resolution and its habits, or takes it up again. */
export async function archiveResolution(who: { userId: string; workspaceId: string }, id: string, archived: boolean): Promise<boolean> {
  const [row] = await sql`
    UPDATE resolutions SET archived_at = CASE WHEN ${archived} THEN now() END
    WHERE id = ${id} AND user_id = ${who.userId} AND workspace_id = ${who.workspaceId} RETURNING id`;
  if (!row) return false;
  await sql`UPDATE habits SET archived_at = CASE WHEN ${archived} THEN now() END WHERE resolution_id = ${id} AND user_id = ${who.userId}`;
  if (archived) await sql`DELETE FROM reminders WHERE habit_id IN (SELECT id FROM habits WHERE resolution_id = ${id})`;
  return true;
}

/** What the weekly check-in says, or null when the resolution is archived. */
export async function resolutionNudge(id: string, timezone: string): Promise<string | null> {
  const [resolution] = await sql`SELECT title, check_in_question, archived_at FROM resolutions WHERE id = ${id}`;
  if (!resolution || resolution.archived_at) return null;
  const habits = (await sql`
    SELECT h.id, h.title, h.small, h.per_week, h.started_on::text, h.archived_at,
      COALESCE((SELECT json_agg(c.day::text ORDER BY c.day) FROM habit_checks c WHERE c.habit_id = h.id AND c.day > current_date - 400), '[]') AS checks
    FROM habits h WHERE h.resolution_id = ${id} AND h.archived_at IS NULL ORDER BY h.created_at`) as Habit[];
  const today = localDate(new Date(), timezone);
  const progress = habits.map((h) => {
    const s = habitState(h, today);
    return `${h.title}: ${s.thisWeek} of ${h.per_week}`;
  });
  const question = resolution.check_in_question || `How is "${resolution.title}" going?`;
  return [progress.length ? `This week: ${progress.join(', ')}.` : '', question].filter(Boolean).join(' ');
}
