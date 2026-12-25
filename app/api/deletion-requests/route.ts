import { NextResponse } from 'next/server';
import { fail, memberOf, UUID } from '@/lib/api/http';
import { deleteResource, isDeletionType, resourceTitle, workspaceRole } from '@/lib/api/deletion';
import { sql } from '@/lib/db/admin';

/** Pending and past delete requests for a workspace. */
export async function GET(req: Request) {
  const workspaceId = new URL(req.url).searchParams.get('workspaceId');
  const member = await memberOf(workspaceId);
  if (member.error) return member.error;

  const rows = await sql`
    SELECT * FROM deletion_requests
    WHERE workspace_id = ${workspaceId}
    ORDER BY created_at DESC
    LIMIT 200`;
  const ids = [...new Set(rows.flatMap((r) => [r.requested_by, r.reviewed_by]).filter((v): v is string => typeof v === 'string'))];
  const people: Record<string, { full_name: string | null; email: string }> = {};
  if (ids.length) {
    const profiles = await sql`SELECT id, full_name, email FROM profiles WHERE id = ANY(${ids}::uuid[])`;
    for (const p of profiles) people[p.id as string] = { full_name: p.full_name as string | null, email: p.email as string };
  }
  const requests = rows.map((r) => ({
    ...r,
    requester: typeof r.requested_by === 'string' ? people[r.requested_by] ?? null : null,
    reviewer: typeof r.reviewed_by === 'string' ? people[r.reviewed_by] ?? null : null,
  }));
  return NextResponse.json({ requests });
}

/**
 * Ask an admin to delete a task, project, note, document or event.
 * An admin/owner may pass `direct: true` to delete immediately (recorded as
 * an approved request). Everyone else gets a pending request.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  const { user, workspaceId } = member;

  const role = await workspaceRole(workspaceId, user.id);
  if (!role || role === 'viewer') return fail('forbidden', 403);
  const isAdmin = role === 'owner' || role === 'admin';

  const type = body.resourceType;
  const id = body.resourceId;
  if (!isDeletionType(type) || typeof id !== 'string' || !UUID.test(id)) return fail('bad_request', 400);
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) || null : null;

  const title = await resourceTitle(workspaceId, type, id);
  if (!title) return fail('not_found', 404);

  if (body.direct === true) {
    if (!isAdmin) return fail('forbidden', 403);
    const deleted = await deleteResource(workspaceId, type, id);
    if (!deleted) return fail('not_found', 404);
    await sql`
      INSERT INTO deletion_requests (workspace_id, resource_type, resource_id, resource_title, reason, requested_by, status, reviewed_by, reviewed_at)
      VALUES (${workspaceId}, ${type}, ${id}, ${title}, ${reason}, ${user.id}, 'approved', ${user.id}, now())`;
    return NextResponse.json({ ok: true, deleted: true });
  }

  const [existing] = await sql`
    SELECT id FROM deletion_requests
    WHERE workspace_id = ${workspaceId} AND resource_type = ${type} AND resource_id = ${id} AND status = 'pending'
    LIMIT 1`;
  if (existing) return NextResponse.json({ ok: true, request: existing, alreadyPending: true });

  const [request] = await sql`
    INSERT INTO deletion_requests (workspace_id, resource_type, resource_id, resource_title, reason, requested_by, status)
    VALUES (${workspaceId}, ${type}, ${id}, ${title}, ${reason}, ${user.id}, 'pending')
    RETURNING *`;
  return NextResponse.json({ ok: true, request }, { status: 201 });
}
