import { NextResponse } from 'next/server';
import { openJob } from '@/lib/ai/guard';
import { readParse } from '@/lib/ai/sarvam';
import { fail, UUID } from '@/lib/api/http';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db/admin';
import { analyzeDocument } from '@/lib/documents/analyze';
import { isTimezone, localDate } from '@/lib/notify/settings';

export const maxDuration = 60;

/** Polled while a document is being read. Finishes it once the text is there. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { data: session } = await auth.getSession();
  if (!session?.user) return fail('unauthorized', 401);
  const { id } = await params;
  const { timezone } = await req.json().catch(() => ({}));
  const [row] = UUID.test(id)
    ? await sql`SELECT status, job, created_at FROM documents WHERE id = ${id} AND created_by = ${session.user.id}` : [];
  if (!row) return fail('not_found', 404);
  if (row.status !== 'reading') return NextResponse.json({ status: row.status });

  const giveUp = async () => {
    await sql`UPDATE documents SET status = 'failed', job = NULL WHERE id = ${id}`;
    return NextResponse.json({ status: 'failed' });
  };
  const job = openJob(row.job ?? '', session.user.id);
  if (!job) return giveUp();
  try {
    const parsed = await readParse(job);
    if (!parsed) {
      return Date.now() - new Date(row.created_at).getTime() > 10 * 60_000 ? giveUp() : NextResponse.json({ status: 'reading' });
    }
    if (!parsed.text) return giveUp();
    const a = await analyzeDocument(parsed.text, localDate(new Date(), isTimezone(timezone) ? timezone : 'Asia/Jakarta'));
    await sql`
      UPDATE documents SET status = 'ready', job = NULL, title = ${a.title}, category = ${a.category}, summary = ${a.summary},
        facts = ${JSON.stringify(a.facts)}::jsonb, dates = ${JSON.stringify(a.dates)}::jsonb,
        tables = ${JSON.stringify(parsed.tables.slice(0, 20))}::jsonb, amount = ${a.amount}, currency = ${a.currency},
        spent_on = ${a.spentOn}, spend_category = ${a.spendCategory}, body = ${parsed.text.slice(0, 200_000)}
      WHERE id = ${id}`;
    return NextResponse.json({ status: 'ready' });
  } catch (error) {
    console.error('[documents/read]', error);
    return giveUp();
  }
}
