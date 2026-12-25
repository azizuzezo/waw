import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { speak } from '@/lib/ai/sarvam';
import { fail, memberOf } from '@/lib/api/http';

export const maxDuration = 60;

/** Reads a short text aloud with Sarvam Bulbul. Body: { workspaceId, text } */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  const { user } = member;

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text || text.length > 2500) return fail('bad_request', 400);
  if (!(await takeQuota(user.id))) return fail('daily_limit', 429);

  try {
    const audio = await speak(text);
    return NextResponse.json({ audio, mime: 'audio/mpeg' });
  } catch (error) {
    console.error('[speak]', error);
    return fail('speak_failed', 502);
  }
}
