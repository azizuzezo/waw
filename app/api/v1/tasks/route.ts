import { sql } from '@/lib/db/admin';
import { resolveApiKey, corsJson, corsOptionsResponse, unauthorized, serverError } from '@/lib/api/auth';
import { findTasks, isUuid, presentTask } from '@/lib/api/tasks';

export const OPTIONS = corsOptionsResponse;

// GET /api/v1/tasks: list this workspace's tasks. Optional ?project_id=,
// ?status=, ?created_by= query params filter the result.
export async function GET(request: Request) {
  const ctx = await resolveApiKey(request);
  if (!ctx) return unauthorized();
  const q = new URL(request.url).searchParams;
  const projectId = q.get('project_id');
  const createdBy = q.get('created_by');
  if ((projectId && !isUuid(projectId)) || (createdBy && !isUuid(createdBy))) return corsJson({ data: [] });
  try {
    const rows = await findTasks(ctx.workspaceId, { projectId, createdBy, status: q.get('status') });
    return corsJson({ data: rows.map((row) => presentTask(row, request, ctx.workspaceSlug)) });
  } catch (error) {
    return serverError('GET /api/v1/tasks', error);
  }
}

// POST /api/v1/tasks: create a task.
// Body: { title, project_id, status?, priority?, due_date?, assignee_id?, description? }
export async function POST(request: Request) {
  const ctx = await resolveApiKey(request);
  if (!ctx) return unauthorized();
  const body = await request.json().catch(() => null);
  if (typeof body?.title !== 'string' || !body.title.trim()) {
    return corsJson({ error: '"title" is required' }, { status: 400 });
  }
  if (typeof body.project_id !== 'string') return corsJson({ error: '"project_id" is required' }, { status: 400 });

  const str = (v: unknown, fallback: string | null = null) => (typeof v === 'string' ? v : fallback);
  try {
    // The project must belong to this key's workspace.
    const [project] = isUuid(body.project_id)
      ? await sql`SELECT id FROM projects WHERE id = ${body.project_id} AND workspace_id = ${ctx.workspaceId}`
      : [];
    if (!project) return corsJson({ error: 'project_id not found in this workspace' }, { status: 404 });

    const [row] = await sql`
      INSERT INTO tasks (workspace_id, project_id, title, status, priority, due_date, assignee_id, description_text, created_by)
      VALUES (${ctx.workspaceId}, ${project.id}, ${body.title.trim()}, ${str(body.status, 'backlog')},
        ${str(body.priority, 'no_priority')}::task_priority, ${str(body.due_date)}::date,
        ${str(body.assignee_id)}::uuid, ${str(body.description)}, ${ctx.createdBy})
      RETURNING id`;
    const [task] = await findTasks(ctx.workspaceId, { id: row.id });
    return corsJson({ data: presentTask(task, request, ctx.workspaceSlug) }, { status: 201 });
  } catch (error) {
    return serverError('POST /api/v1/tasks', error);
  }
}
