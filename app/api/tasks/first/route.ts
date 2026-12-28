import { NextResponse } from 'next/server';
import { takeQuota } from '@/lib/ai/guard';
import { decide } from '@/lib/ai/sarvam';
import { fail, memberOf } from '@/lib/api/http';

export const maxDuration = 30;

interface TaskInput { id: string; title: string; due: string | null; priority: string | null }

/** Sarvam Prism picks the open task that hurts most if it waits until tomorrow. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  const tasks: TaskInput[] = (Array.isArray(body.tasks) ? body.tasks : []).slice(0, 8)
    .map((t: Record<string, unknown>) => ({
      id: String(t.id ?? ''), title: String(t.title ?? '').slice(0, 200),
      due: typeof t.due === 'string' ? t.due.slice(0, 10) : null,
      priority: typeof t.priority === 'string' ? t.priority.slice(0, 20) : null,
    }))
    .filter((t: TaskInput) => t.id && t.title);
  if (!tasks.length) return NextResponse.json({ picks: [] });
  if (!(await takeQuota(member.user.id))) return fail('daily_limit', 429);
  try {
    const answer = await decide(
      { today: typeof body.today === 'string' ? body.today.slice(0, 10) : null, tasks },
      Object.fromEntries(tasks.map((t, i) => [`t${i}`, {
        type: 'noul' as const,
        instructions: `Would it cause real harm (a missed deadline, a fee, someone blocked) if "${t.title}" waited until tomorrow?`,
      }])),
    );
    const picks = tasks.map((t, i) => ({ id: t.id, score: answer.yes(`t${i}`) })).sort((a, b) => b.score - a.score);
    return NextResponse.json({ picks });
  } catch (error) {
    console.error('[tasks/first]', error);
    return fail('prism_failed', 502);
  }
}
