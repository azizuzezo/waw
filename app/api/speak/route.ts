import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { isLanguage, isSpoken } from '@/lib/ai/languages';
import { speak, translate } from '@/lib/ai/sarvam';
import { fail, memberOf } from '@/lib/api/http';

export const maxDuration = 60;

/**
 * Reads a short text aloud with Bulbul, after it has been put into the chosen
 * language. Languages without a voice come back as text, with audio null. Body: { workspaceId, text, language }
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  const { user } = member;

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const language = body.language ?? 'en-IN';
  if (!text || text.length > 2500 || !isLanguage(language)) return fail('bad_request', 400);
  if (!(await takeQuota(user.id))) return fail('daily_limit', 429);

  try {
    // Text that is English already comes back unchanged.
    const said = await translate(text, language);
    return NextResponse.json({ audio: isSpoken(language) ? await speak(said, language) : null, mime: 'audio/mpeg', text: said });
  } catch (error) {
    console.error('[speak]', error);
    return fail('speak_failed', 502);
  }
}
