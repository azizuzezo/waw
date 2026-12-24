import { sql } from '@/lib/db/admin';
import { taskPath } from '@/lib/tasks/meta';

interface TaskFilter {
  id?: string | null;
  projectId?: string | null;
  status?: string | null;
  createdBy?: string | null;
}

/**
 * Tasks in the shape every /api/v1 response shares, newest first. `creator`
 * is who created the task (through the API: the admin who owns the key).
 */
export async function findTasks(workspaceId: string, f: TaskFilter = {}) {
  const { id = null, projectId = null, status = null, createdBy = null } = f;
  return sql`
    SELECT t.id, t.task_number, t.project_id, t.title, t.description_text, t.status, t.priority, t.assignee_id,
      t.due_date::text, t.completed_at, t.created_by, t.created_at, t.updated_at,
      CASE WHEN c.id IS NOT NULL
        THEN json_build_object('id', c.id, 'full_name', c.full_name, 'email', c.email) END AS creator
    FROM tasks t LEFT JOIN profiles c ON c.id = t.created_by
    WHERE t.workspace_id = ${workspaceId}
      AND (${id}::uuid IS NULL OR t.id = ${id}::uuid)
      AND (${projectId}::uuid IS NULL OR t.project_id = ${projectId}::uuid)
      AND (${status}::text IS NULL OR t.status = ${status})
      AND (${createdBy}::uuid IS NULL OR t.created_by = ${createdBy}::uuid)
    ORDER BY t.created_at DESC`;
}

/** Adds the task's own web link. */
export function presentTask(row: Record<string, unknown>, request: Request, workspaceSlug: string) {
  const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
  return { ...row, url: `${origin}${taskPath(workspaceSlug, row.task_number as number)}` };
}

/** Resolves `:id` (a UUID, or a number: /tasks/42 is task #42) to the task's UUID. */
export async function resolveTaskId(workspaceId: string, id: string): Promise<string | null> {
  if (/^\d{1,9}$/.test(id)) {
    const [row] = await sql`SELECT id FROM tasks WHERE workspace_id = ${workspaceId} AND task_number = ${Number(id)}`;
    return row?.id ?? null;
  }
  if (!isUuid(id)) return null;
  const [row] = await sql`SELECT id FROM tasks WHERE workspace_id = ${workspaceId} AND id = ${id}`;
  return row?.id ?? null;
}

export const isUuid = (v: unknown): v is string =>
  typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
