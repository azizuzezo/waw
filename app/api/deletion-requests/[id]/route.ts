import { NextResponse } from 'next/server';
import { fail, UUID } from '@/lib/api/http';
import { deleteResource, isDeletionType, workspaceRole } from '@/lib/api/deletion';
import { sql } from '@/lib/db/admin';
import { createClient } from '@/lib/db/server';

type Ctx = { params: Promise<{ id: string }> };

/** Approve, reject or withdraw a delete request. */
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!UUID.test(id)) return fail('bad_request', 400);

  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return fail('unauthorized', 401);

  const body = await req.json().catch(() => ({}));
  const action = body.action;
  if (action !== 'approve' && action !== 'reject' && action !== 'withdraw') return fail('bad_request', 400);

  const [request] = await sql`SELECT * FROM deletion_requests WHERE id = ${id}`;
  if (!request) return fail('not_found', 404);

  const role = await workspaceRole(request.workspace_id as string, user.id);
  const isAdmin = role === 'owner' || role === 'admin';

  if (action === 'withdraw') {
    if (request.requested_by !== user.id) return fail('forbidden', 403);
    if (request.status !== 'pending') return fail('not_pending', 409);
    const [row] = await sql`
      UPDATE deletion_requests SET status = 'withdrawn'
      WHERE id = ${id} AND status = 'pending' RETURNING *`;
    return NextResponse.json({ ok: true, request: row });
  }

  if (!isAdmin) return fail('forbidden', 403);
  if (request.status !== 'pending') return fail('not_pending', 409);

  if (action === 'reject') {
    const [row] = await sql`
      UPDATE deletion_requests SET status = 'rejected', reviewed_by = ${user.id}, reviewed_at = now()
      WHERE id = ${id} AND status = 'pending' RETURNING *`;
    return NextResponse.json({ ok: true, request: row });
  }

  // Approve: remove the row, then mark the request approved.
  const type = request.resource_type;
  if (!isDeletionType(type)) return fail('bad_request', 400);
  await deleteResource(request.workspace_id as string, type, request.resource_id as string);
  const [row] = await sql`
    UPDATE deletion_requests SET status = 'approved', reviewed_by = ${user.id}, reviewed_at = now()
    WHERE id = ${id} AND status = 'pending' RETURNING *`;
  return NextResponse.json({ ok: true, request: row });
}
