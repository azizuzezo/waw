import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth/server';
import { openJob, sealJob, takeQuota } from '@/lib/inbox/guard';
import { FILE_TYPES, MAX_FILE_BYTES, MAX_TEXT } from '@/lib/inbox/types';
import { readParse, startParse } from '@/lib/sarvam';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Starts reading a document with Sarvam Document AI. */
export async function POST(req: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user) return fail('unauthorized', 401);

  const file = (await req.formData().catch(() => null))?.get('file');
  if (!(file instanceof File) || !FILE_TYPES.includes(file.type)) return fail('unsupported_file', 400);
  if (file.size === 0 || file.size > MAX_FILE_BYTES) return fail('file_too_large', 413);
  if (!(await takeQuota(session.user.id))) return fail('daily_limit', 429);

  try {
    return NextResponse.json({ job: sealJob(await startParse(file), session.user.id) });
  } catch (error) {
    console.error('[inbox/parse]', error);
    return fail('read_failed', 502);
  }
}

/** Polled by the browser: `{ text: null }` until the document is ready. */
export async function GET(req: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user) return fail('unauthorized', 401);
  const jobId = openJob(new URL(req.url).searchParams.get('job') ?? '', session.user.id);
  if (!jobId) return fail('not_found', 404);

  try {
    const text = await readParse(jobId);
    return NextResponse.json({ text: text === null ? null : text.slice(0, MAX_TEXT) });
  } catch (error) {
    console.error('[inbox/parse]', error);
    return fail('read_failed', 502);
  }
}
