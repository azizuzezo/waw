import { NextResponse } from 'next/server';
import { getSiteAdmin } from '@/lib/auth/admin';
import { sql } from '@/lib/db/admin';

export async function GET() {
  if (!(await getSiteAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  const users = await sql`
    SELECT p.id, p.email, p.full_name, p.avatar_url, p.created_at,
      COALESCE((SELECT json_agg(json_build_object('id', w.id, 'name', w.name, 'slug', w.slug))
                FROM workspaces w WHERE w.owner_id = p.id), '[]') AS owned_workspaces,
      (SELECT count(*)::int FROM workspace_members m WHERE m.user_id = p.id) AS membership_count
    FROM profiles p ORDER BY p.created_at DESC`;
  return NextResponse.json({ users });
}
