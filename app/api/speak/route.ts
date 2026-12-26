import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { isSpoken } from '@/lib/ai/languages';
import { speak, translate } from '@/lib/ai/sarvam';
import { fail, memberOf } from '@/lib/api/http';

export const maxDuration = 60;

/**
 * Reads a short text aloud with Bulbul, after Mayura has put it into the
 * chosen language. Body: { workspaceId, text, language }
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  const { user } = member;

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const language = body.language ?? 'en-IN';
  if (!text || text.length > 2500 || !isSpoken(language)) return fail('bad_request', 400);
  if (!(await takeQuota(user.id))) return fail('daily_limit', 429);

  try {
    // Text that is English already comes back unchanged.
    const said = await translate(text, language);
    return NextResponse.json({ audio: await speak(said, language), mime: 'audio/mpeg', text: said });
  } catch (error) {
    console.error('[speak]', error);
    return fail('speak_failed', 502);
  }
}
