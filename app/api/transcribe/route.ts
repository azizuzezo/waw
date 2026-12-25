import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { transcribe } from '@/lib/ai/sarvam';
import { fail } from '@/lib/api/http';
import { auth } from '@/lib/auth/server';

/** Speech to text for clips of up to 30 seconds. */
export async function POST(req: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user) return fail('unauthorized', 401);
  const audio = (await req.formData().catch(() => null))?.get('audio');
  if (!(audio instanceof File) || !audio.type.startsWith('audio/') || audio.size === 0 || audio.size > 4 * 1024 * 1024) {
    return fail('bad_audio', 400);
  }
  if (!(await takeQuota(session.user.id))) return fail('daily_limit', 429);
  try {
    return NextResponse.json({ text: await transcribe(audio) });
  } catch (error) {
    console.error('[transcribe]', error);
    return fail('transcribe_failed', 502);
  }
}
