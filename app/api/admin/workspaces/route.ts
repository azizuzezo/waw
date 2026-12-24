import { NextResponse } from 'next/server';
import { getSiteAdmin } from '@/lib/auth/admin';
import { sql } from '@/lib/db/admin';

export async function GET() {
  if (!(await getSiteAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  const workspaces = await sql`
    SELECT w.id, w.name, w.slug, w.created_at,
      json_build_object('id', p.id, 'full_name', p.full_name, 'email', p.email) AS owner,
      (SELECT count(*)::int FROM workspace_members m WHERE m.workspace_id = w.id) AS member_count
    FROM workspaces w JOIN profiles p ON p.id = w.owner_id
    ORDER BY w.created_at DESC`;
  return NextResponse.json({ workspaces });
}
