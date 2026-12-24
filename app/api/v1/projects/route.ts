import { sql } from '@/lib/db/admin';
import { resolveApiKey, corsJson, corsOptionsResponse, unauthorized, serverError } from '@/lib/api/auth';

export const OPTIONS = corsOptionsResponse;

// `creator` is who created the project (for projects created through the API,
// the admin who owns the API key).
const listProjects = (workspaceId: string, id: string | null = null) => sql`
  SELECT p.id, p.name, p.description, p.color, p.icon, p.status, p.created_by, p.created_at, p.updated_at,
    CASE WHEN c.id IS NOT NULL
      THEN json_build_object('id', c.id, 'full_name', c.full_name, 'email', c.email) END AS creator
  FROM projects p LEFT JOIN profiles c ON c.id = p.created_by
  WHERE p.workspace_id = ${workspaceId} AND (${id}::uuid IS NULL OR p.id = ${id}::uuid)
  ORDER BY p.created_at DESC`;

// GET /api/v1/projects: list this workspace's projects.
export async function GET(request: Request) {
  const ctx = await resolveApiKey(request);
  if (!ctx) return unauthorized();
  try {
    return corsJson({ data: await listProjects(ctx.workspaceId) });
  } catch (error) {
    return serverError('GET /api/v1/projects', error);
  }
}

// POST /api/v1/projects: create a project. Body: { name, description?, color? }
export async function POST(request: Request) {
  const ctx = await resolveApiKey(request);
  if (!ctx) return unauthorized();
  const body = await request.json().catch(() => null);
  if (typeof body?.name !== 'string' || !body.name.trim()) {
    return corsJson({ error: '"name" is required' }, { status: 400 });
  }
  try {
    const [row] = await sql`
      INSERT INTO projects (workspace_id, name, description, color, created_by)
      VALUES (${ctx.workspaceId}, ${body.name.trim()},
        ${typeof body.description === 'string' ? body.description : null},
        ${typeof body.color === 'string' ? body.color : '#106CD8'}, ${ctx.createdBy})
      RETURNING id`;
    const [data] = await listProjects(ctx.workspaceId, row.id);
    return corsJson({ data }, { status: 201 });
  } catch (error) {
    return serverError('POST /api/v1/projects', error);
  }
}
