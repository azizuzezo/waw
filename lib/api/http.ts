import 'server-only';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/db/server';

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The signed-in user and an RLS client, if they belong to the workspace. */
export async function memberOf(workspaceId: unknown) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: fail('unauthorized', 401) };
  if (typeof workspaceId !== 'string' || !UUID.test(workspaceId)) return { error: fail('bad_request', 400) };
  const { data } = await db
    .from('workspace_members').select('user_id').eq('workspace_id', workspaceId).eq('user_id', user.id).maybeSingle();
  return data ? { db, user, workspaceId } : { error: fail('not_found', 404) };
}
