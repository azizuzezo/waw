import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { dictate, transcribe } from '@/lib/ai/sarvam';
import { fail } from '@/lib/api/http';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db/admin';

/** Names the person is likely to say: people and projects in their workspaces. */
async function knownNames(userId: string): Promise<string[]> {
  const rows = await sql`
    WITH mine AS (SELECT workspace_id FROM workspace_members WHERE user_id = ${userId})
    SELECT DISTINCT full_name AS name FROM profiles JOIN workspace_members m ON m.user_id = profiles.id WHERE m.workspace_id IN (SELECT * FROM mine) AND full_name <> 'Guest'
    UNION SELECT name FROM projects WHERE workspace_id IN (SELECT * FROM mine) AND status = 'active' LIMIT 100`;
  return rows.map((r) => String(r.name ?? '').trim().slice(0, 64)).filter(Boolean);
}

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
    const text = await dictate(audio, await knownNames(session.user.id)).catch((error) => {
      console.error('[transcribe] dictate', error);
      return transcribe(audio);
    });
    return NextResponse.json({ text });
  } catch (error) {
    console.error('[transcribe]', error);
    return fail('transcribe_failed', 502);
  }
}
