import { NextResponse } from 'next/server';
import { getSiteAdmin } from '@/lib/auth/admin';
import { sql } from '@/lib/db/admin';

export async function POST(req: Request) {
  if (!(await getSiteAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  const { workspaceId } = await req.json().catch(() => ({}));
  if (typeof workspaceId !== 'string') {
    return NextResponse.json({ error: 'workspaceId is required' }, { status: 400 });
  }
  const [workspace] = await sql`DELETE FROM workspaces WHERE id = ${workspaceId} RETURNING id, name, slug`;
  if (!workspace) return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
  return NextResponse.json({ success: true, workspace });
}
