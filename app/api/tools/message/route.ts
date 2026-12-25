import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { analyzeMessage } from '@/lib/ai/message';
import { MAX_TEXT } from '@/lib/ai/message-types';
import { fail, memberOf } from '@/lib/api/http';

export const maxDuration = 60;

/** Suggests tasks and a reply for a message. Body: { workspaceId, text, today, isDocument } */
export async function POST(req: Request) {
  const { workspaceId, text, today, isDocument } = await req.json().catch(() => ({}));
  const member = await memberOf(workspaceId);
  if (member.error) return member.error;
  if (typeof text !== 'string' || !text.trim()) return fail('bad_request', 400);
  if (text.length > MAX_TEXT) return fail('text_too_long', 413);
  if (!(await takeQuota(member.user.id))) return fail('daily_limit', 429);

  const { data: rows } = await member.db
    .from('workspace_members').select('user_id, profile:profiles(full_name, email)').eq('workspace_id', member.workspaceId);
  const team = ((rows ?? []) as unknown as { user_id: string; profile: { full_name: string | null; email: string } | null }[])
    .map((m) => ({ id: m.user_id, name: m.profile?.full_name || m.profile?.email || '' })).filter((m) => m.name);
  // The browser sends its own date, since the server may be a day off.
  const day = typeof today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(today) && !Number.isNaN(Date.parse(today))
    ? today : new Date().toISOString().slice(0, 10);
  try {
    return NextResponse.json(await analyzeMessage(text.trim(), team, day, isDocument === true));
  } catch (error) {
    console.error('[tools/message]', error);
    return fail('analyze_failed', 502);
  }
}
