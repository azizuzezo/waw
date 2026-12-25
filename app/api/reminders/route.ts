import { NextResponse } from 'next/server';
import { fail, memberOf, UUID } from '@/lib/api/http';
import { createReminder, REPEATS, wake, type Repeat } from '@/lib/notify/reminders';

const uuid = (v: unknown) => (typeof v === 'string' && UUID.test(v) ? v : null);

/**
 * Creates a reminder, or replaces it when `id` is given. The row could be
 * written from the browser, but the sender also has to learn about the time.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const member = await memberOf(body.workspaceId);
  if (member.error) return member.error;
  const { db, user, workspaceId } = member;

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 200) : '';
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1000) || null : null;
  const at = new Date(body.at);
  const repeat: Repeat = REPEATS.includes(body.repeat) ? body.repeat : 'none';
  if (!title || Number.isNaN(at.getTime())) return fail('bad_request', 400);
  if (at.getTime() < Date.now() - 60_000) return fail('past_time', 400);

  if (uuid(body.id)) {
    const { data } = await db.from('reminders')
      .update({ title, note, remind_at: at.toISOString(), repeat, status: 'scheduled', last_result: null })
      .eq('id', body.id).select('id');
    if (!data?.length) return fail('not_found', 404);
    await wake(at);
    return NextResponse.json({ id: body.id });
  }

  // Links are only kept if row level security lets this person see the target.
  const linked = async (table: 'tasks' | 'documents' | 'events', id: unknown) => {
    if (!uuid(id)) return null;
    const { data } = await db.from(table).select('id').eq('id', id as string).eq('workspace_id', workspaceId).maybeSingle();
    return data ? (id as string) : null;
  };
  const [taskId, documentId, eventId] = await Promise.all([
    linked('tasks', body.taskId), linked('documents', body.documentId), linked('events', body.eventId),
  ]);
  const id = await createReminder({ userId: user.id, workspaceId, title, note, at, repeat, taskId, documentId, eventId });
  return NextResponse.json({ id }, { status: 201 });
}
