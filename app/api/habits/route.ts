import { NextResponse } from 'next/server';
import { fail, memberOf, UUID } from '@/lib/api/http';
import { sql } from '@/lib/db/admin';
import { isClock, listHabits, saveHabit } from '@/lib/notify/habits';
import { isTimezone } from '@/lib/notify/settings';

/** The signed-in person's own habits. */
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const member = await memberOf(query.get('workspaceId'));
  if (member.error) return member.error;
  const timezone = query.get('timezone');
  if (!isTimezone(timezone)) return fail('bad_request', 400);
  return NextResponse.json({ habits: await listHabits(member.user.id, member.workspaceId, timezone) });
}

/** Creates a habit, or changes it when `id` is given. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
  if (!title || !Number.isInteger(body.perWeek) || body.perWeek < 1 || body.perWeek > 7 || !isTimezone(body.timezone)) return fail('bad_request', 400);
  if (body.reminderTime && !isClock(body.reminderTime)) return fail('bad_request', 400);
  if (body.id !== undefined && !UUID.test(String(body.id))) return fail('bad_request', 400);
  const id = await saveHabit(
    { userId: member.user.id, workspaceId: member.workspaceId, timezone: body.timezone },
    { title, small: typeof body.small === 'string' ? body.small : null, perWeek: body.perWeek, reminderTime: body.reminderTime || null }, body.id);
  return id ? NextResponse.json({ id }) : fail('not_found', 404);
}

/** Stops a habit or takes it up again. Its history stays. */
export async function PATCH(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  if (!UUID.test(String(body.id)) || typeof body.archived !== 'boolean') return fail('bad_request', 400);
  const [row] = await sql`
    UPDATE habits SET archived_at = CASE WHEN ${body.archived} THEN now() END
    WHERE id = ${body.id} AND user_id = ${member.user.id} AND workspace_id = ${member.workspaceId} RETURNING id`;
  if (!row) return fail('not_found', 404);
  if (body.archived) await sql`DELETE FROM reminders WHERE habit_id = ${row.id}`;
  return NextResponse.json({ ok: true });
}
