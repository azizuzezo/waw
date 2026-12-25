import { sql } from '@/lib/db/admin';
import { resolveApiKey, corsJson, corsOptionsResponse, unauthorized, serverError } from '@/lib/api/auth';
import { findTasks, presentTask, resolveTaskId } from '@/lib/api/tasks';

export const OPTIONS = corsOptionsResponse;

type Ctx = { params: Promise<{ id: string }> };
const notFound = () => corsJson({ error: 'Task not found' }, { status: 404 });

// `:id` is the task's UUID or its number (/tasks/42 for task #42).

// GET /api/v1/tasks/:id
export async function GET(request: Request, { params }: Ctx) {
  const ctx = await resolveApiKey(request);
  if (!ctx) return unauthorized();
  try {
    const id = await resolveTaskId(ctx.workspaceId, (await params).id);
    if (!id) return notFound();
    const [task] = await findTasks(ctx.workspaceId, { id });
    return corsJson({ data: presentTask(task, request, ctx.workspaceSlug) });
  } catch (error) {
    return serverError('GET /api/v1/tasks/:id', error);
  }
}

// PATCH /api/v1/tasks/:id: update any subset of
// { title, status, priority, due_date, assignee_id, description }
export async function PATCH(request: Request, { params }: Ctx) {
  const ctx = await resolveApiKey(request);
  if (!ctx) return unauthorized();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return corsJson({ error: 'Invalid JSON body' }, { status: 400 });

  const isText = (v: unknown) => typeof v === 'string';
  const has = {
    title: isText(body.title),
    status: isText(body.status),
    priority: isText(body.priority),
    due: isText(body.due_date) || body.due_date === null,
    assignee: isText(body.assignee_id) || body.assignee_id === null,
    description: isText(body.description),
  };
  if (!Object.values(has).some(Boolean)) {
    return corsJson({ error: 'No recognized fields to update' }, { status: 400 });
  }

  try {
    const id = await resolveTaskId(ctx.workspaceId, (await params).id);
    if (!id) return notFound();
    // Moving into (or out of) a "done" column stamps completed_at, as in the app.
    await sql`
      UPDATE tasks SET
        title = CASE WHEN ${has.title} THEN ${body.title?.trim?.() ?? null}::text ELSE title END,
        status = CASE WHEN ${has.status} THEN ${body.status ?? null}::text ELSE status END,
        priority = CASE WHEN ${has.priority} THEN ${body.priority ?? null}::task_priority ELSE priority END,
        due_date = CASE WHEN ${has.due} THEN ${body.due_date ?? null}::date ELSE due_date END,
        assignee_id = CASE WHEN ${has.assignee} THEN ${body.assignee_id ?? null}::uuid ELSE assignee_id END,
        description_text = CASE WHEN ${has.description} THEN ${body.description ?? null}::text ELSE description_text END,
        completed_at = CASE WHEN ${has.status} THEN (
          SELECT now() FROM task_statuses s
          WHERE s.workspace_id = ${ctx.workspaceId} AND s.key = ${body.status ?? null} AND s.is_done
        ) ELSE completed_at END
      WHERE id = ${id}`;
    const [task] = await findTasks(ctx.workspaceId, { id });
    return corsJson({ data: presentTask(task, request, ctx.workspaceSlug) });
  } catch (error) {
    return serverError('PATCH /api/v1/tasks/:id', error);
  }
}

// DELETE /api/v1/tasks/:id — cancels the task. Work data is never hard-deleted
// through the API; an admin can approve a delete request in the app.
export async function DELETE(request: Request, { params }: Ctx) {
  const ctx = await resolveApiKey(request);
  if (!ctx) return unauthorized();
  try {
    const id = await resolveTaskId(ctx.workspaceId, (await params).id);
    if (!id) return notFound();
    await sql`UPDATE tasks SET status = 'cancelled', completed_at = NULL WHERE id = ${id}`;
    const [task] = await findTasks(ctx.workspaceId, { id });
    return corsJson({ data: presentTask(task, request, ctx.workspaceSlug), cancelled: true });
  } catch (error) {
    return serverError('DELETE /api/v1/tasks/:id', error);
  }
}
