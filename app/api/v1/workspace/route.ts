import { sql } from '@/lib/db/admin';
import { resolveApiKey, corsJson, corsOptionsResponse, unauthorized } from '@/lib/api/auth';

export const OPTIONS = corsOptionsResponse;

// GET /api/v1/workspace: the workspace this API key belongs to.
export async function GET(request: Request) {
  const ctx = await resolveApiKey(request);
  if (!ctx) return unauthorized();
  const [data] = await sql`SELECT id, name, slug, created_at FROM workspaces WHERE id = ${ctx.workspaceId}`;
  return data ? corsJson({ data }) : corsJson({ error: 'Workspace not found' }, { status: 404 });
}
