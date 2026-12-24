import { NextResponse } from 'next/server';
import { getSiteAdmin } from '@/lib/auth/admin';
import { sql } from '@/lib/db/admin';

export async function POST(req: Request) {
  const admin = await getSiteAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  const { userId } = await req.json().catch(() => ({}));
  if (typeof userId !== 'string') return NextResponse.json({ error: 'userId is required' }, { status: 400 });
  if (userId === admin.id) {
    return NextResponse.json({ error: 'You cannot delete your own account from here' }, { status: 400 });
  }
  // Cascades to the profile, the workspaces they own, and everything in them.
  await sql`DELETE FROM neon_auth."user" WHERE id = ${userId}`;
  return NextResponse.json({ success: true });
}
