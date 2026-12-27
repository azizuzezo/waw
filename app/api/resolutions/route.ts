import { NextResponse } from 'next/server';
import { fail, memberOf, UUID } from '@/lib/api/http';
import { isClock } from '@/lib/notify/habits';
import { isTimezone } from '@/lib/notify/settings';
import { archiveResolution, createResolution, listResolutions } from '@/lib/resolutions';

/** The signed-in person's own New Year resolutions. */
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const member = await memberOf(query.get('workspaceId'));
  if (member.error) return member.error;
  const timezone = query.get('timezone');
  if (!isTimezone(timezone)) return fail('bad_request', 400);
  return NextResponse.json({ resolutions: await listResolutions(member.user.id, member.workspaceId, timezone) });
}

/** Turns a resolution into habits, a first task and a weekly check-in. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
  if (!title || !isTimezone(body.timezone)) return fail('bad_request', 400);
  if (body.checkInTime && !isClock(body.checkInTime)) return fail('bad_request', 400);
  try {
    const resolution = await createResolution(
      { userId: member.user.id, workspaceId: member.workspaceId, timezone: body.timezone },
      {
        title,
        why: typeof body.why === 'string' ? body.why : null,
        checkInDay: Number.isInteger(body.checkInDay) ? body.checkInDay : undefined,
        checkInTime: body.checkInTime || undefined,
      },
    );
    return NextResponse.json({ resolution });
  } catch (error) {
    console.error('[resolutions]', error);
    return fail('resolution_failed', 502);
  }
}

/** Stops a resolution and its habits, or takes it up again. */
export async function PATCH(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  if (!UUID.test(String(body.id)) || typeof body.archived !== 'boolean') return fail('bad_request', 400);
  const ok = await archiveResolution({ userId: member.user.id, workspaceId: member.workspaceId }, body.id, body.archived);
  return ok ? NextResponse.json({ ok: true }) : fail('not_found', 404);
}
