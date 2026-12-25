import { NextResponse } from 'next/server';
import { fail, memberOf, UUID } from '@/lib/api/http';
import { isDate } from '@/lib/habits';
import { checkHabit } from '@/lib/notify/habits';

/** Ticks or unticks a day. Body: { workspaceId, id, day, done } */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  const at = isDate(body.day) ? Date.parse(`${body.day}T00:00:00Z`) : NaN;
  // The day is local to the person, so it may be up to 14 hours ahead of UTC.
  if (!UUID.test(String(body.id)) || typeof body.done !== 'boolean' || !(at <= Date.now() + 14 * 36e5) || at < Date.now() - 366 * 864e5) return fail('bad_request', 400);
  const habit = await checkHabit(member.user.id, member.workspaceId, body.id, body.day, body.done);
  return habit ? NextResponse.json({ ok: true }) : fail('not_found', 404);
}
