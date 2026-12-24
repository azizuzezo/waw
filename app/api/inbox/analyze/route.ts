import { NextResponse } from 'next/server';
import { createClient } from '@/lib/db/server';
import { analyzeMessage } from '@/lib/inbox/analyze';
import { takeQuota } from '@/lib/inbox/guard';
import { MAX_TEXT } from '@/lib/inbox/types';

export const maxDuration = 60;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Suggests tasks and a reply for a message. Body: { workspaceId, text, today } */
export async function POST(req: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return fail('unauthorized', 401);

  const { workspaceId, text, today } = await req.json().catch(() => ({}));
  if (typeof workspaceId !== 'string' || typeof text !== 'string' || !text.trim()) return fail('bad_request', 400);
  if (text.length > MAX_TEXT) return fail('text_too_long', 413);

  // Row level security returns members only to people in the workspace.
  const { data: rows } = await db
    .from('workspace_members')
    .select('user_id, profile:profiles(full_name, email)')
    .eq('workspace_id', workspaceId);
  const members = (rows ?? []) as unknown as { user_id: string; profile: { full_name: string | null; email: string } | null }[];
  if (!members.some((m) => m.user_id === user.id)) return fail('not_found', 404);
  if (!(await takeQuota(user.id))) return fail('daily_limit', 429);

  // The browser sends its own date, since the server may be a day off.
  const day = typeof today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(today) && !Number.isNaN(Date.parse(today))
    ? today
    : new Date().toISOString().slice(0, 10);
  try {
    const team = members.map((m) => ({ id: m.user_id, name: m.profile?.full_name || m.profile?.email || '' })).filter((m) => m.name);
    return NextResponse.json(await analyzeMessage(text.trim(), team, day));
  } catch (error) {
    console.error('[inbox/analyze]', error);
    return fail('analyze_failed', 502);
  }
}
