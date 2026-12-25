import { NextResponse } from 'next/server';
import { sql } from '@/lib/db/admin';
import { createClient } from '@/lib/db/server';
import { APP_URL, emailConfigured, sendEmail } from '@/lib/email';
import { taskPath, taskRef } from '@/lib/tasks/meta';

/**
 * Sends collaboration emails (mentions, replies, status changes) for a task.
 *
 * Nothing identifying is trusted from the client: the actor is read from the
 * session, the link to the task's own page is built from the workspace slug and
 * the task number in the DB (the task must belong to that workspace), and
 * recipient addresses come from profiles that must belong to the same
 * workspace. The caller must be a member of that workspace.
 */
type Kind = 'mention' | 'comment' | 'status';

interface Payload {
  workspaceId?: string;
  taskId?: string;
  recipientIds?: string[];
  kind?: Kind;
  taskTitle?: string;
  detail?: string;
  location?: string;
}

export async function POST(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!emailConfigured()) return NextResponse.json({ sent: 0, skipped: true });

  let body: Payload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  const workspaceId = body.workspaceId;
  const kind = body.kind;
  const taskTitle = typeof body.taskTitle === 'string' ? body.taskTitle.trim().slice(0, 300) : '';
  const recipientIds = [...new Set((body.recipientIds ?? []).filter((id): id is string => typeof id === 'string' && id.length > 0))]
    .filter((id) => id !== user.id)
    .slice(0, 20);

  if (!workspaceId || !body.taskId || !taskTitle || !['mention', 'comment', 'status'].includes(kind ?? '') || recipientIds.length === 0) {
    return NextResponse.json({ sent: 0 });
  }

  // Caller must be a member of the workspace the task belongs to.
  const { data: membership } = await db
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (!membership) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { data: workspace } = await db
    .from('workspaces')
    .select('slug')
    .eq('id', workspaceId)
    .maybeSingle();
  const { data: actor } = await db
    .from('profiles')
    .select('full_name, email')
    .eq('id', user.id)
    .maybeSingle();

  // The task must belong to this workspace; its number gives it its own link.
  const { data: taskRow } = await db
    .from('tasks')
    .select('task_number, title')
    .eq('id', body.taskId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();
  if (!taskRow) return NextResponse.json({ sent: 0 });

  const link = `${APP_URL}${taskPath(workspace?.slug || workspaceId, taskRow.task_number)}`;
  // "#12 Task title", so the number shows up in the subject and body.
  const ref = taskRef(taskRow.task_number);
  const labelledTitle = ref ? `${ref} ${taskTitle}` : taskTitle;
  const actorName = actor?.full_name || actor?.email || 'Teammate';

  // Only profiles of members of THIS workspace can receive mail.
  const { data: memberRows } = await db
    .from('workspace_members')
    .select('user_id')
    .eq('workspace_id', workspaceId)
    .in('user_id', recipientIds);
  const allowedIds = new Set(((memberRows ?? []) as Array<{ user_id: string }>).map((m) => m.user_id));
  const allowedRecipients = recipientIds.filter((id) => allowedIds.has(id));
  const optedOut = await sql`SELECT user_id FROM notification_settings WHERE NOT email_enabled AND user_id = ANY(${allowedRecipients}::uuid[])`;
  const recipients = allowedRecipients.filter((id) => !optedOut.some((o) => o.user_id === id));
  if (recipients.length === 0) return NextResponse.json({ sent: 0 });

  const { data: profiles } = await db
    .from('profiles')
    .select('id, email')
    .in('id', recipients);

  const detail = typeof body.detail === 'string' ? body.detail.slice(0, 500) : undefined;
  const [subject, text] = {
    mention: [
      `${actorName} mentioned you in ${labelledTitle}`,
      `You were mentioned in ${body.location === 'comment' ? 'a comment' : 'the task description'}.`,
    ],
    comment: [`${actorName} replied on ${labelledTitle}`, detail || 'Open the task to read the reply.'],
    status: [`${actorName} moved ${labelledTitle}`, detail ? `It is now in ${detail}.` : 'Its status changed.'],
  }[kind as Kind];
  const results = await Promise.allSettled(
    ((profiles ?? []) as Array<{ id: string; email: string }>)
      .filter((p) => p.email)
      .map((p) => sendEmail({ to: p.email, subject, body: text, action: { label: 'Open task', url: link } })),
  );

  const sent = results.filter((r) => r.status === 'fulfilled').length;
  const failures = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failures.length) console.error('[notifications/email] failed:', failures.map((r) => r.reason));

  return NextResponse.json({ sent, failed: failures.length });
}
