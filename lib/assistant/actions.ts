import 'server-only';
import type { ToolSpec } from '@/lib/ai/sarvam';
import { sql } from '@/lib/db/admin';
import { isDate } from '@/lib/habits';
import { checkHabit, isClock, saveHabit } from '@/lib/notify/habits';
import { createResolution } from '@/lib/resolutions';
import { createReminder, REPEATS, type Repeat } from '@/lib/notify/reminders';
import { zonedTime } from '@/lib/notify/settings';
import type { TaskPriority } from '@/types';
import type { AssistantContext } from './context';
import type { AssistantAction } from './types';

const PRIORITIES = ['urgent', 'high', 'medium', 'low', 'no_priority'];
const date = { type: 'string', description: 'YYYY-MM-DD' };
const moment = { type: 'string', description: 'Local time, YYYY-MM-DDTHH:MM' };
const object = (properties: object, required: string[]) => ({ type: 'object', properties, required });

export const TOOLS: ToolSpec[] = [
  {
    name: 'create_tasks',
    description: 'Add one or more tasks to the board.',
    parameters: object({
      tasks: {
        type: 'array',
        items: object({
          title: { type: 'string', description: 'Starts with a verb, under 80 characters' },
          detail: { type: 'string' },
          due_date: date,
          priority: { type: 'string', enum: PRIORITIES },
          project: { type: 'string', description: 'Exact name of an existing project' },
        }, ['title']),
      },
    }, ['tasks']),
  },
  {
    name: 'update_task',
    description: 'Change a task or mark it done. Find the task by its number, or by its title when the number is not known.',
    parameters: object({
      number: { type: 'integer', description: 'Task number from the data, if known' },
      task: { type: 'string', description: 'Title or part of the title of the task to change, when the number is not known' },
      title: { type: 'string', description: 'New title, only when renaming the task' },
      detail: { type: 'string', description: 'New notes or detail for the task' },
      due_date: date,
      priority: { type: 'string', enum: PRIORITIES },
      project: { type: 'string', description: 'Exact name of an existing project to move the task to' },
      done: { type: 'boolean' },
    }, []),
  },
  {
    name: 'delete_task',
    description: 'Delete (cancel) a task so it leaves the board. Work data is cancelled, not erased, and can be restored from the Cancelled column. Find the task by its number, or by its title when the number is not known.',
    parameters: object({
      number: { type: 'integer', description: 'Task number from the data, if known' },
      task: { type: 'string', description: 'Title or part of the title of the task to delete, when the number is not known' },
    }, []),
  },
  {
    name: 'create_reminder',
    description: 'Send the person a reminder at a time. Use it for "remind me" and "snooze".',
    parameters: object({
      title: { type: 'string' }, at: moment, repeat: { type: 'string', enum: [...REPEATS] },
      task_number: { type: 'integer', description: 'Only if it is about an existing task' },
    }, ['title', 'at']),
  },
  {
    name: 'cancel_reminder',
    description: 'Stop a scheduled reminder.',
    parameters: object({ id: { type: 'string' } }, ['id']),
  },
  {
    name: 'create_event',
    description: 'Put an event on the calendar.',
    parameters: object({
      title: { type: 'string' }, start: moment, end: moment, location: { type: 'string' },
    }, ['title', 'start']),
  },
  {
    name: 'save_note',
    description: 'Save text as a note.',
    parameters: object({ title: { type: 'string' }, text: { type: 'string' } }, ['title', 'text']),
  },
  {
    name: 'create_habit',
    description: 'Start tracking something they want to do regularly, such as reading or a morning walk. Not for one-off tasks.',
    parameters: object({
      title: { type: 'string', description: 'Short, e.g. "Read 10 pages"' },
      times_per_week: { type: 'integer', description: '7 for every day' },
      reminder: { type: 'string', description: 'HH:MM, only if they want to be reminded' },
      small: { type: 'string', description: 'A version that takes five minutes, for bad days' },
    }, ['title', 'times_per_week']),
  },
  {
    name: 'check_habit',
    description: 'Tick a habit from the data as done, or untick it.',
    parameters: object({ id: { type: 'string' }, day: { type: 'string', description: 'YYYY-MM-DD, today if left out' }, done: { type: 'boolean' } }, ['id', 'done']),
  },
  {
    name: 'create_resolution',
    description: 'Turn a New Year resolution or a goal they want to keep into a weekly plan: small habits, a first step for today and a weekly check-in. Use it when they state a resolution or a goal, not for a one-off task.',
    parameters: object({
      title: { type: 'string', description: 'The resolution in their words, e.g. "Read more books"' },
      why: { type: 'string', description: 'Why it matters to them, if they said' },
      check_in_day: { type: 'integer', description: '0 is Sunday, 1 is Monday ... 6 is Saturday' },
      check_in_time: { type: 'string', description: 'HH:MM local time for the weekly check-in' },
    }, ['title']),
  },
  {
    name: 'read_document',
    description: 'Get the full text of a saved document to answer a question about it.',
    parameters: object({ id: { type: 'string' } }, ['id']),
  },
  {
    name: 'read_note',
    description: 'Get the full text of a note.',
    parameters: object({ id: { type: 'string' } }, ['id']),
  },
];

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const UUID = /^[0-9a-f-]{36}$/i;

/** Tiptap JSON for plain text, one paragraph per line. */
export const textDoc = (text: string) => ({
  type: 'doc',
  content: text.split('\n').map((line) => ({ type: 'paragraph', ...(line.trim() && { content: [{ type: 'text', text: line }] }) })),
});

export interface NewTask { title: string; detail?: string | null; dueDate?: string | null; priority?: string; assigneeId?: string | null }

export interface Actor { userId: string; workspaceId: string; timezone: string; context: AssistantContext }

interface TaskRow { id: string; task_number: number; title: string; status: string }

/** Finds a task by number, or by title when the number is missing or wrong. */
async function findTask(workspaceId: string, args: Record<string, unknown>): Promise<TaskRow | null> {
  const number = Number(args.number);
  if (Number.isInteger(number) && number > 0) {
    const [row] = await sql`SELECT id, task_number, title, status FROM tasks WHERE workspace_id = ${workspaceId} AND task_number = ${number}`;
    if (row) return row as TaskRow;
  }
  const query = str(args.task, 200) || str(args.title, 200);
  if (!query) return null;
  const rows = await sql`SELECT id, task_number, title, status FROM tasks WHERE workspace_id = ${workspaceId} AND status <> 'cancelled' ORDER BY created_at DESC LIMIT 200` as TaskRow[];
  const q = query.toLowerCase();
  const exact = rows.find((r) => r.title.toLowerCase() === q);
  if (exact) return exact;
  const contains = rows.find((r) => r.title.toLowerCase().includes(q) || q.includes(r.title.toLowerCase()));
  if (contains) return contains;
  const words = q.split(/\s+/).filter((w) => w.length > 2);
  if (!words.length) return null;
  let best: { row: TaskRow; score: number } | null = null;
  for (const row of rows) {
    const title = row.title.toLowerCase();
    const score = words.filter((w) => title.includes(w)).length;
    if (score > 0 && (!best || score > best.score)) best = { row, score };
  }
  return best && best.score >= Math.ceil(words.length / 2) ? best.row : null;
}

const taskChoices = (context: AssistantContext) => context.tasks.slice(0, 12).map((t) => ({ number: t.number, title: t.title }));

async function createTasks({ userId, workspaceId, context }: Actor, tasks: NewTask[], projectName?: string) {
  let project = context.projects.find((p) => p.name.toLowerCase() === projectName?.toLowerCase()) ?? context.projects[0];
  if (!project) {
    const [created] = await sql`
      INSERT INTO projects (workspace_id, name, created_by) VALUES (${workspaceId}, 'General', ${userId}) RETURNING id, name`;
    project = created as { id: string; name: string };
    context.projects.push(project);
  }
  const rows = await sql`
    INSERT INTO tasks (workspace_id, project_id, title, description, description_text, priority, due_date, assignee_id, created_by, status)
    SELECT ${workspaceId}, ${project.id}, x.title, x.description, x.detail, x.priority::task_priority, x.due::date, ${userId}, ${userId},
      COALESCE((SELECT key FROM task_statuses WHERE workspace_id = ${workspaceId} AND NOT is_done ORDER BY key <> 'todo', position LIMIT 1), 'todo')
    FROM jsonb_to_recordset(${JSON.stringify(tasks.map((t) => ({
      title: t.title,
      detail: t.detail || null,
      description: t.detail ? textDoc(t.detail) : null,
      priority: PRIORITIES.includes(t.priority ?? '') ? t.priority : 'no_priority',
      due: isDate(t.dueDate) ? t.dueDate : null,
    })))}::jsonb) AS x(title text, detail text, description jsonb, priority text, due text)
    RETURNING id, task_number, title, due_date::text AS due`;
  return rows as { id: string; task_number: number; title: string; due: string | null }[];
}

/** Runs one tool call. `result` goes back to the model, `actions` to the screen. */
export async function runAction(actor: Actor, name: string, args: Record<string, unknown>): Promise<{ result: unknown; actions?: AssistantAction[] }> {
  const { userId, workspaceId, timezone, context } = actor;
  switch (name) {
    case 'create_tasks': {
      const raw = Array.isArray(args.tasks) ? args.tasks : (args.title ? [args] : []);
      const list = raw.slice(0, 20) as Record<string, unknown>[];
      const tasks = list.map((t) => ({
        title: str(t.title, 200), detail: str(t.detail, 2000), dueDate: isDate(t.due_date) ? t.due_date : null, priority: str(t.priority, 20),
      })).filter((t) => t.title);
      if (!tasks.length) return { result: { error: 'no tasks given' } };
      const rows = await createTasks(actor, tasks, str(list[0].project, 200));
      return {
        result: { created: rows.map((r) => ({ number: r.task_number, title: r.title })) },
        actions: rows.map((r) => ({ kind: 'task', id: r.id, title: r.title, detail: r.due, path: `/tasks/${r.task_number}` })),
      };
    }
    case 'update_task': {
      const found = await findTask(workspaceId, args);
      if (!found) return { result: { error: 'no task matched', tasks: taskChoices(context) } };
      const done = typeof args.done === 'boolean' ? args.done : null;
      const detailGiven = typeof args.detail === 'string';
      const detail = detailGiven ? str(args.detail, 2000) : null;
      const clearDue = args.due_date === null || args.due_date === '' || args.due_date === 'none';
      const due = isDate(args.due_date) ? args.due_date : null;
      const projectName = str(args.project, 200);
      let projectId: string | null = null;
      if (projectName) {
        const project = context.projects.find((p) => p.name.toLowerCase() === projectName.toLowerCase());
        if (!project) return { result: { error: `no project named ${projectName}`, projects: context.projects.map((p) => p.name) } };
        projectId = project.id;
      }
      const [row] = await sql`
        UPDATE tasks SET
          title = COALESCE(${str(args.title, 200) || null}, title),
          description = CASE WHEN ${detailGiven}::boolean THEN ${detail ? JSON.stringify(textDoc(detail)) : null}::jsonb ELSE description END,
          description_text = CASE WHEN ${detailGiven}::boolean THEN ${detail} ELSE description_text END,
          due_date = CASE WHEN ${clearDue}::boolean THEN NULL ELSE COALESCE(${due}::date, due_date) END,
          priority = COALESCE(${PRIORITIES.includes(str(args.priority, 20)) ? (args.priority as TaskPriority) : null}::task_priority, priority),
          project_id = COALESCE(${projectId}::uuid, project_id),
          status = CASE ${done}::boolean
            WHEN true THEN COALESCE((SELECT key FROM task_statuses WHERE workspace_id = ${workspaceId} AND is_done ORDER BY position LIMIT 1), status)
            WHEN false THEN COALESCE((SELECT key FROM task_statuses WHERE workspace_id = ${workspaceId} AND NOT is_done ORDER BY key <> 'todo', position LIMIT 1), status)
            ELSE status END,
          completed_at = CASE ${done}::boolean WHEN true THEN now() WHEN false THEN NULL ELSE completed_at END
        WHERE workspace_id = ${workspaceId} AND id = ${found.id}
        RETURNING id, task_number, title`;
      if (!row) return { result: { error: 'no task matched', tasks: taskChoices(context) } };
      return {
        result: { ok: true, number: row.task_number, title: row.title },
        actions: [{ kind: done ? 'done' : 'updated', id: row.id, title: row.title, detail: null, path: `/tasks/${row.task_number}` }],
      };
    }
    case 'delete_task': {
      const found = await findTask(workspaceId, args);
      if (!found) return { result: { error: 'no task matched', tasks: taskChoices(context) } };
      if (found.status === 'cancelled') return { result: { error: 'that task is already cancelled', number: found.task_number, title: found.title } };
      const [row] = await sql`
        UPDATE tasks SET status = 'cancelled', completed_at = NULL
        WHERE workspace_id = ${workspaceId} AND id = ${found.id}
        RETURNING id, task_number, title`;
      if (!row) return { result: { error: 'no task matched', tasks: taskChoices(context) } };
      return {
        result: { ok: true, number: row.task_number, title: row.title },
        actions: [{ kind: 'cancelled', id: row.id, title: row.title, detail: null, path: `/tasks/${row.task_number}` }],
      };
    }
    case 'create_reminder': {
      const title = str(args.title, 200);
      let at: Date;
      try {
        at = zonedTime(str(args.at, 16), timezone);
      } catch {
        return { result: { error: 'at must look like 2026-12-28T09:00' } };
      }
      if (!title) return { result: { error: 'title is empty' } };
      if (at.getTime() < Date.now() - 60_000) return { result: { error: `that time has passed, it is ${context.clock} now` } };
      const [task] = args.task_number
        ? await sql`SELECT id FROM tasks WHERE workspace_id = ${workspaceId} AND task_number = ${Number(args.task_number) || 0}`
        : [];
      const repeat = REPEATS.includes(args.repeat as Repeat) ? (args.repeat as Repeat) : 'none';
      const id = await createReminder({ userId, workspaceId, title, at, repeat, taskId: task?.id });
      return { result: { ok: true }, actions: [{ kind: 'reminder', id, title, detail: at.toISOString(), path: '/reminders' }] };
    }
    case 'cancel_reminder': {
      const id = str(args.id, 36);
      const [row] = UUID.test(id)
        ? await sql`DELETE FROM reminders WHERE id = ${id} AND user_id = ${userId} RETURNING title` : [];
      return row
        ? { result: { ok: true }, actions: [{ kind: 'updated', id, title: `Cancelled: ${row.title}`, detail: null, path: '/reminders' }] }
        : { result: { error: 'no such reminder' } };
    }
    case 'create_event': {
      const title = str(args.title, 200);
      try {
        const start = zonedTime(str(args.start, 16), timezone);
        const given = args.end ? zonedTime(str(args.end, 16), timezone) : null;
        const end = given && given > start ? given : new Date(start.getTime() + 36e5);
        if (!title) return { result: { error: 'title is empty' } };
        const [row] = await sql`
          INSERT INTO events (workspace_id, title, start_at, end_at, location, created_by)
          VALUES (${workspaceId}, ${title}, ${start}, ${end}, ${str(args.location, 200) || null}, ${userId}) RETURNING id`;
        return { result: { ok: true }, actions: [{ kind: 'event', id: row.id, title, detail: start.toISOString(), path: '/calendar' }] };
      } catch {
        return { result: { error: 'start must look like 2026-12-28T09:00' } };
      }
    }
    case 'save_note': {
      const text = str(args.text, 20_000);
      const title = str(args.title, 200) || 'Note';
      const [row] = await sql`
        INSERT INTO notes (workspace_id, title, content, content_text, created_by)
        VALUES (${workspaceId}, ${title}, ${JSON.stringify(textDoc(text))}::jsonb, ${text}, ${userId}) RETURNING id`;
      return { result: { ok: true }, actions: [{ kind: 'note', id: row.id, title, detail: null, path: `/notes?open=${row.id}` }] };
    }
    case 'create_habit': {
      const title = str(args.title, 120);
      if (!title) return { result: { error: 'title is empty' } };
      const perWeek = Math.min(7, Math.max(1, Math.round(Number(args.times_per_week)) || 7));
      const id = await saveHabit(actor, { title, perWeek, small: str(args.small, 200), reminderTime: isClock(args.reminder) ? args.reminder : null });
      return { result: { ok: true, id }, actions: [{ kind: 'habit', id: id!, title, detail: null, path: '/habits' }] };
    }
    case 'check_habit': {
      const id = str(args.id, 36);
      const day = isDate(args.day) ? args.day : context.today;
      if (day > context.today) return { result: { error: 'that day has not come yet' } };
      const habit = UUID.test(id) ? await checkHabit(userId, workspaceId, id, day, args.done !== false) : null;
      if (!habit) return { result: { error: 'no such habit' } };
      return { result: { ok: true }, actions: [{ kind: args.done === false ? 'updated' : 'habit_done', id, title: habit.title, detail: null, path: '/habits' }] };
    }
    case 'create_resolution': {
      const title = str(args.title, 120);
      if (!title) return { result: { error: 'title is empty' } };
      const resolution = await createResolution(actor, {
        title, why: str(args.why, 300) || null,
        checkInDay: Number.isInteger(args.check_in_day) ? Number(args.check_in_day) : undefined,
        checkInTime: isClock(args.check_in_time) ? args.check_in_time : undefined,
      });
      return {
        result: { ok: true, id: resolution.id, habits: resolution.habits.map((h) => h.title), firstStep: resolution.first_step, checkIn: resolution.check_in_at },
        actions: [{ kind: 'resolution', id: resolution.id, title: resolution.title, detail: resolution.check_in_at, path: '/resolution' }],
      };
    }
    case 'read_document': {
      const id = str(args.id, 36);
      const [row] = UUID.test(id) ? await sql`
        SELECT title, facts, dates, left(body, 30000) AS text FROM documents
        WHERE id = ${id} AND workspace_id = ${workspaceId} AND (shared OR created_by = ${userId})` : [];
      return { result: row ?? { error: 'no such document' } };
    }
    case 'read_note': {
      const id = str(args.id, 36);
      const [row] = UUID.test(id)
        ? await sql`SELECT title, left(content_text, 30000) AS text FROM notes WHERE id = ${id} AND workspace_id = ${workspaceId}` : [];
      return { result: row ?? { error: 'no such note' } };
    }
    default:
      return { result: { error: 'unknown tool' } };
  }
}
