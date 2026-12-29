import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { fail, memberOf } from '@/lib/api/http';
import { writeBriefing } from '@/lib/assistant/briefing';
import { isLocale } from '@/lib/i18n/locales';
import { getSettings } from '@/lib/notify/settings';

export const maxDuration = 30;

/** A short look at today, written by DeepSeek V4.1 Flash. Body: { workspaceId, locale } */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  if (!(await takeQuota(member.user.id))) return fail('daily_limit', 429);
  try {
    const { timezone } = await getSettings(member.user.id);
    const text = await writeBriefing(member.user.id, member.workspaceId, timezone, isLocale(body.locale) ? body.locale : undefined);
    return NextResponse.json({ text });
  } catch (error) {
    console.error('[briefing]', error);
    return fail('briefing_failed', 502);
  }
}
