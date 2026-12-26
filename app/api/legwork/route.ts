import { NextResponse } from 'next/server';
import { openJob, sealJob, takeFeature } from '@/lib/ai/guard';
import { readAgent, startAgent } from '@/lib/ai/sarvam';
import { fail, memberOf, UUID } from '@/lib/api/http';
import { sql } from '@/lib/db/admin';
import type { Legwork, LegworkResult } from '@/lib/legwork';
import { isTimezone, localDate } from '@/lib/notify/settings';

export const maxDuration = 60;

const GIVE_UP_MS = 5 * 60_000;
const hostAndPath = (url: string) => { try { const u = new URL(url); return (u.host.replace(/^www\./, '') + u.pathname).replace(/\/$/, ''); } catch { return ''; } };

/**
 * Research for one task by a Cowork agent (scripts/legwork-agent.mjs).
 * `start: true` begins it, and calls without it ask whether it is done.
 * Body: { workspaceId, taskId, timezone, start? }
 */
export async function POST(req: Request) {
  const { workspaceId, taskId, timezone, start } = await req.json().catch(() => ({}));
  const member = await memberOf(workspaceId);
  if (member.error) return member.error;
  const { db, user } = member;
  const agent = process.env.SARVAM_LEGWORK_AGENT_ID;
  if (!agent) return fail('legwork_failed', 503);
  const { data: task } = UUID.test(String(taskId))
    ? await db.from('tasks').select('id,title,description_text,due_date,legwork').eq('id', taskId).eq('workspace_id', member.workspaceId).maybeSingle() : { data: null };
  if (!task) return fail('not_found', 404);
  const { data: me } = await db.from('workspace_members').select('role').eq('workspace_id', member.workspaceId).eq('user_id', user.id).maybeSingle();
  if (me?.role === 'viewer') return fail('not_found', 404);

  const save = (legwork: Legwork | null) => sql`UPDATE tasks SET legwork = ${legwork && JSON.stringify(legwork)}::jsonb WHERE id = ${task.id}`;
  const current = task.legwork as Legwork | null;

  if (start) {
    if (current?.status === 'working' && Date.now() - Date.parse(current.startedAt) < GIVE_UP_MS) return NextResponse.json({ status: 'working' });
    if (!(await takeFeature(user.id, 'legwork'))) return fail('feature_limit', 429);
    const zone = isTimezone(timezone) ? timezone : 'Asia/Kolkata';
    try {
      const job = await startAgent(agent, user.id, [
        `Today: ${localDate(new Date(), zone)}. The person's time zone is ${zone}, which tells you their country.`,
        `Task: ${task.title}`,
        task.due_date && `Due: ${task.due_date}`,
        task.description_text && `Their notes: ${String(task.description_text).slice(0, 2000)}`,
      ].filter(Boolean).join('\n'));
      await save({ status: 'working', job: sealJob(job, user.id), by: user.id, startedAt: new Date().toISOString() });
      return NextResponse.json({ status: 'working' });
    } catch (error) {
      console.error('[legwork] start', error);
      return fail('legwork_failed', 502);
    }
  }

  if (current?.status !== 'working') return NextResponse.json({ status: current?.status ?? 'none', result: current?.result });
  const job = openJob(current.job, current.by);
  try {
    if (!job) throw new Error('bad job');
    const done = await readAgent<LegworkResult>(job);
    if (!done) {
      if (Date.now() - Date.parse(current.startedAt) > GIVE_UP_MS) throw new Error('took too long');
      return NextResponse.json({ status: 'working' });
    }
    // Only pages a search really returned count as sources.
    const seen = new Map([...done.pages].map((url) => [hostAndPath(url), url]));
    const sources = done.answer.sources.flatMap((s) => { const url = seen.get(hostAndPath(s.url)); return url && /^https?:/.test(url) ? [{ title: s.title, url }] : []; });
    const result = { ...done.answer, sources };
    await save({ status: 'ready', result, finishedAt: new Date().toISOString() });
    return NextResponse.json({ status: 'ready', result });
  } catch (error) {
    console.error('[legwork]', error);
    await save(null);
    return fail('legwork_failed', 502);
  }
}
