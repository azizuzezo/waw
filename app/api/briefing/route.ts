import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { fail, memberOf } from '@/lib/api/http';
import { writeBriefing } from '@/lib/assistant/briefing';
import { isTimezone } from '@/lib/notify/settings';

/** Today in a few sentences. Body: { workspaceId, timezone } */
export async function POST(req: Request) {
  const { workspaceId, timezone } = await req.json().catch(() => ({}));
  const member = await memberOf(workspaceId);
  if (member.error) return member.error;
  if (!(await takeQuota(member.user.id))) return fail('daily_limit', 429);
  try {
    const text = await writeBriefing(member.user.id, workspaceId, isTimezone(timezone) ? timezone : 'Asia/Jakarta');
    return NextResponse.json({ text });
  } catch (error) {
    console.error('[briefing]', error);
    return fail('briefing_failed', 502);
  }
}
