import 'server-only';
import { sql } from '@/lib/db/admin';
import { habitState } from '@/lib/habits';
import { listHabits } from '@/lib/notify/habits';
import { addDays, localDate, localTime } from '@/lib/notify/settings';

interface OpenTask {
  number: number;
  title: string;
  due: string | null;
  /** The due date in words, seen from today. */
  when?: string;
  priority: string;
  status: string;
  project: string;
  assignee: string | null;
}

/** "today", "tomorrow", "in 3 days": worked out here, because models slip when they compare dates. */
export function dayWord(day: string, today: string): string {
  const days = Math.round((Date.parse(day.slice(0, 10)) - Date.parse(today)) / 864e5);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days < 0 ? `${-days} days ago` : `in ${days} days`;
}

/**
 * What the assistant knows about one person's work. Everything is read for a
 * user who has been checked as a member, and documents only if they may see
 * them.
 */
export async function loadContext(userId: string, workspaceId: string, timezone: string) {
  const now = new Date();
  const today = localDate(now, timezone);
  const [[person], team, projects, tasks, events, reminders, sentReminders, documents, notes, habits, resolutions] = await Promise.all([
    sql`SELECT COALESCE(NULLIF(full_name, ''), split_part(email, '@', 1)) AS name FROM profiles WHERE id = ${userId}`,
    sql`SELECT p.id, COALESCE(NULLIF(p.full_name, ''), p.email) AS name FROM workspace_members m
        JOIN profiles p ON p.id = m.user_id WHERE m.workspace_id = ${workspaceId} LIMIT 50`,
    sql`SELECT id, name FROM projects WHERE workspace_id = ${workspaceId} AND status = 'active' ORDER BY created_at LIMIT 40`,
    sql`SELECT t.task_number AS number, t.title, t.due_date::text AS due, t.priority, s.name AS status, pr.name AS project,
          CASE WHEN t.assignee_id = ${userId} THEN 'me' ELSE COALESCE(a.full_name, a.email) END AS assignee
        FROM tasks t JOIN task_statuses s ON s.workspace_id = t.workspace_id AND s.key = t.status
        JOIN projects pr ON pr.id = t.project_id LEFT JOIN profiles a ON a.id = t.assignee_id
        WHERE t.workspace_id = ${workspaceId} AND NOT s.is_done AND t.status <> 'cancelled'
        ORDER BY (t.assignee_id = ${userId}) DESC NULLS LAST, t.due_date NULLS LAST, t.created_at DESC LIMIT 60`,
    sql`SELECT title, start_at, end_at, all_day, location, recurrence FROM events
        WHERE workspace_id = ${workspaceId} AND (
          (recurrence = 'none' AND end_at >= now() - interval '12 hours' AND start_at < now() + interval '14 days')
          OR (recurrence <> 'none' AND start_at < now() + interval '14 days' AND (recurrence_until IS NULL OR recurrence_until >= current_date))
        ) ORDER BY start_at LIMIT 40`,
    sql`SELECT id, title, remind_at, repeat FROM reminders
        WHERE user_id = ${userId} AND workspace_id = ${workspaceId} AND status = 'scheduled' ORDER BY remind_at LIMIT 30`,
    sql`SELECT r.title, r.last_sent_at, t.task_number FROM reminders r LEFT JOIN tasks t ON t.id = r.task_id
        WHERE r.user_id = ${userId} AND r.workspace_id = ${workspaceId} AND r.last_sent_at > now() - interval '24 hours'
        ORDER BY r.last_sent_at DESC LIMIT 5`,
    sql`SELECT id, title, category, summary, dates, amount, currency, spent_on::text FROM documents
        WHERE workspace_id = ${workspaceId} AND status = 'ready' AND (shared OR created_by = ${userId})
        ORDER BY created_at DESC LIMIT 40`,
    sql`SELECT id, title FROM notes WHERE workspace_id = ${workspaceId} ORDER BY updated_at DESC LIMIT 30`,
    listHabits(userId, workspaceId, timezone),
    sql`SELECT id, title, first_step, check_in_question, check_in_day, check_in_time FROM resolutions
        WHERE user_id = ${userId} AND workspace_id = ${workspaceId} AND archived_at IS NULL ORDER BY created_at DESC LIMIT 5`,
  ]);
  return {
    name: person?.name as string,
    today,
    clock: localTime(now, timezone),
    team: team as { id: string; name: string }[],
    projects: projects as { id: string; name: string }[],
    tasks: (tasks as OpenTask[]).map((t) => ({ ...t, when: t.due ? dayWord(t.due, today) : undefined })),
    events: events.map((e) => ({
      title: e.title,
      when: e.recurrence === 'none' ? dayWord(localDate(e.start_at, timezone), today) : undefined,
      start: e.all_day ? localDate(e.start_at, timezone) : localTime(e.start_at, timezone),
      end: e.all_day ? undefined : localTime(e.end_at, timezone),
      location: e.location ?? undefined,
      repeats: e.recurrence === 'none' ? undefined : e.recurrence,
    })),
    reminders: reminders.map((r) => ({
      id: r.id, title: r.title, at: localTime(r.remind_at, timezone), when: dayWord(localDate(r.remind_at, timezone), today), repeat: r.repeat === 'none' ? undefined : r.repeat,
    })),
    sentReminders: sentReminders.map((r) => ({
      title: r.title, sent: localTime(r.last_sent_at, timezone), task: r.task_number ?? undefined,
    })),
    documents,
    notes,
    habits: habits.filter((h) => !h.archived_at).map((h) => {
      const { done, thisWeek, streak, unit } = habitState(h, today);
      return { id: h.id, title: h.title, timesPerWeek: h.per_week, reminder: h.reminder_time ?? undefined, doneToday: done, doneThisWeek: thisWeek, streak: `${streak} ${unit}s` };
    }),
    resolutions: resolutions.map((r) => ({
      id: r.id, title: r.title, firstStep: r.first_step ?? undefined,
      checkIn: `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][r.check_in_day as number]} ${r.check_in_time}`,
      habits: habits.filter((h) => h.resolution_id === r.id && !h.archived_at).map((h) => h.title),
    })),
  };
}

export type AssistantContext = Awaited<ReturnType<typeof loadContext>>;

/** What falls on a day, sorted by code so that the model only has to read it out. */
export function agenda(c: AssistantContext, day: string): string[] {
  const at = (time: string) => (time.length > 10 ? ` at ${time.slice(11, 16)}` : '');
  return [
    ...c.events.filter((e) => isOn(day, e)).map((e) => `event: ${e.title}${at(e.start)}`),
    ...c.reminders.filter((r) => r.at.slice(0, 10) === day).map((r) => `reminder: ${r.title}${at(r.at)}`),
    ...c.tasks.filter((t) => t.due === day && (t.assignee === 'me' || !t.assignee)).map((t) => `task: ${t.title}`),
  ];
}

/** Whether an event, given by its local start, falls on a day. */
export function isOn(day: string, event: { start: string; repeats?: string }) {
  const first = event.start.slice(0, 10);
  if (first === day || !event.repeats || first > day) return first === day;
  if (event.repeats === 'monthly') return first.slice(8) === day.slice(8);
  return event.repeats === 'daily' || ((Date.parse(day) - Date.parse(first)) / 864e5) % 7 === 0;
}

/** A 14-day calendar, because models miscount weekdays. */
export const dayTable = (today: string) =>
  Array.from({ length: 14 }, (_, i) => {
    const date = addDays(today, i);
    const weekday = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
    return `${weekday} ${date}${i === 0 ? ' (today)' : i === 1 ? ' (tomorrow)' : ''}`;
  }).join(', ');
