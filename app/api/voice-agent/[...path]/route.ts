import { NextResponse } from 'next/server';
import { takeFeature } from '@/lib/ai/guard';
import { fail } from '@/lib/api/http';
import { auth } from '@/lib/auth/server';
import { voiceAgent } from '@/lib/ai/voice-agent';

/**
 * Stands in for Sarvam's runtime when the browser asks for a call: it adds the
 * key here, always for Waw's own agent, and hands back the short-lived address.
 */
export async function GET(req: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user) return fail('unauthorized', 401);
  const agent = voiceAgent();
  if (!agent) return fail('not_found', 404);
  if (!(await takeFeature(session.user.id, 'call'))) return fail('feature_limit', 429);

  const url = new URL(`https://apps.sarvam.ai/api/app-runtime/orgs/${agent.org}/workspaces/${agent.workspace}/apps/${agent.app}/url`);
  const kind = new URL(req.url).searchParams.get('interaction_type');
  if (kind) url.searchParams.set('interaction_type', kind);
  url.searchParams.set('user_identifier', session.user.id);
  url.searchParams.set('user_identifier_type', 'custom');
  const res = await fetch(url, { headers: { 'X-API-Key': agent.key }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) {
    console.error('[voice-agent]', res.status, (await res.text()).slice(0, 300));
    return fail('call_failed', 502);
  }
  return NextResponse.json(await res.json(), { headers: { 'Cache-Control': 'no-store' } });
}
