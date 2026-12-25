import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { fail, memberOf } from '@/lib/api/http';
import { runAssistant } from '@/lib/assistant/run';
import { isTimezone } from '@/lib/notify/settings';

export const maxDuration = 60;

/** One message to the assistant. Body: { workspaceId, text, timezone } */
export async function POST(req: Request) {
  const { workspaceId, text, timezone } = await req.json().catch(() => ({}));
  const member = await memberOf(workspaceId);
  if (member.error) return member.error;
  if (typeof text !== 'string' || !text.trim() || text.length > 8000) return fail('bad_request', 400);
  if (!(await takeQuota(member.user.id))) return fail('daily_limit', 429);
  try {
    return NextResponse.json(await runAssistant({
      userId: member.user.id, workspaceId, text: text.trim(), source: 'app',
      timezone: isTimezone(timezone) ? timezone : 'Asia/Jakarta',
    }));
  } catch (error) {
    console.error('[assistant]', error);
    return fail('assistant_failed', 502);
  }
}
