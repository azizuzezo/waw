import { NextResponse } from 'next/server';
import { voiceAgent } from '@/lib/ai/voice-agent';
import { fail, memberOf } from '@/lib/api/http';
import { loadContext } from '@/lib/assistant/context';
import { isTimezone } from '@/lib/notify/settings';

/** What a call needs: the agent's IDs (not secret) and what is on the person's list. */
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const member = await memberOf(query.get('workspaceId'));
  if (member.error) return member.error;
  const agent = voiceAgent();
  if (!agent) return NextResponse.json({ enabled: false });
  const timezone = query.get('timezone');
  if (!query.has('call')) return NextResponse.json({ enabled: true });
  if (!isTimezone(timezone)) return fail('bad_request', 400);
  const c = await loadContext(member.user.id, member.workspaceId, timezone);
  const tasks = c.tasks.filter((t) => t.assignee === 'me' || !t.assignee).slice(0, 12);
  return NextResponse.json({
    enabled: true, org: agent.org, workspace: agent.workspace, app: agent.app, user: member.user.id,
    variables: {
      user_name: c.name || 'there',
      today: c.today,
      open_tasks: tasks.map((t) => `${t.title}${t.due ? ` (due ${t.due})` : ''}`).join('; ') || 'nothing yet',
    },
  });
}
