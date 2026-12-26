import { NextResponse } from 'next/server';
import { openJob, sealJob, takeFeature } from '@/lib/ai/guard';
import { isDubbed } from '@/lib/ai/languages';
import { readDub, startDub } from '@/lib/ai/sarvam';
import { fail } from '@/lib/api/http';
import { auth } from '@/lib/auth/server';

export const maxDuration = 60;

/**
 * A voice message in another language, in the speaker's own voice (Sarvam
 * Content Studio). A form with `audio` and `language` starts it and returns a
 * job; JSON { job } asks for the result. Waw keeps neither recording.
 */
export async function POST(req: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user) return fail('unauthorized', 401);
  const userId = session.user.id;

  if (req.headers.get('content-type')?.startsWith('application/json')) {
    const { job } = await req.json().catch(() => ({}));
    const id = typeof job === 'string' ? openJob(job, userId) : null;
    if (!id) return fail('not_found', 404);
    try {
      const dub = await readDub(id);
      return NextResponse.json(dub ? { status: 'ready', ...dub } : { status: 'working' });
    } catch (error) {
      console.error('[dub]', error);
      return fail('dub_failed', 502);
    }
  }

  const form = await req.formData().catch(() => null);
  const [audio, language] = [form?.get('audio'), form?.get('language')];
  if (!isDubbed(language)) return fail('bad_request', 400);
  // A WAV of 30 seconds at 16 kHz is just under 1 MB.
  if (!(audio instanceof File) || audio.type !== 'audio/wav' || audio.size < 16_000 || audio.size > 1_100_000) return fail('bad_audio', 400);
  if (!(await takeFeature(userId, 'dub'))) return fail('feature_limit', 429);
  try {
    return NextResponse.json({ job: sealJob(await startDub(audio, language), userId) });
  } catch (error) {
    console.error('[dub] start', error);
    return fail('dub_failed', 502);
  }
}
