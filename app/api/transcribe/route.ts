import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { understand } from '@/lib/ai/hear';
import { transcribe } from '@/lib/ai/sarvam';
import { fail } from '@/lib/api/http';
import { auth } from '@/lib/auth/server';

/**
 * Speech to text for clips of up to 30 seconds. With `exact` the words are
 * kept as spoken (Saaras). Otherwise Dictate tidies them up, and Saaras
 * takes over if that fails.
 */
export async function POST(req: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user) return fail('unauthorized', 401);
  const form = await req.formData().catch(() => null);
  const audio = form?.get('audio');
  if (!(audio instanceof File) || !audio.type.startsWith('audio/') || audio.size === 0 || audio.size > 4 * 1024 * 1024) {
    return fail('bad_audio', 400);
  }
  if (!(await takeQuota(session.user.id))) return fail('daily_limit', 429);
  try {
    if (form?.get('exact')) return NextResponse.json({ text: await transcribe(audio) });
    const { text } = await understand(audio, session.user.id);
    return NextResponse.json({ text });
  } catch (error) {
    console.error('[transcribe]', error);
    return fail('transcribe_failed', 502);
  }
}
