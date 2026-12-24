import { NextResponse } from 'next/server';
import { createClient } from '@/lib/db/server';
import { sendWhatsAppMessage, whatsappRelayConfigured } from '@/lib/whatsapp/relay';

/**
 * Relays workspace updates to a WhatsApp group through the shared DuaCincin
 * WO WhatsApp engine.
 *
 * Nothing identifying is trusted from the client: the actor comes from the
 * session, the caller must be a member of the workspace, the group JID comes
 * from the workspace row (or the server-only env fallback), and the message
 * body is built from database rows (task/project/event/note/meeting).
 */
type EventName =
  | 'task.created'
  | 'task.updated'
  | 'task.status_changed'
  | 'task.completed'
  | 'task.reopened'
  | 'task.comment'
  | 'task.deleted'
  | 'project.created'
  | 'project.updated'
  | 'project.deleted'
  | 'event.created'
  | 'event.updated'
  | 'event.deleted'
  | 'note.created'
  | 'note.updated'
  | 'note.deleted'
  | 'member.invited'
  | 'member.role_changed'
  | 'member.removed'
  | 'meeting.created'
  | 'meeting.ended'
  | 'test';

const ALLOWED_EVENTS: EventName[] = [
  'task.created', 'task.updated', 'task.status_changed', 'task.completed', 'task.reopened',
  'task.comment', 'task.deleted',
  'project.created', 'project.updated', 'project.deleted',
  'event.created', 'event.updated', 'event.deleted',
  'note.created', 'note.updated', 'note.deleted',
  'member.invited', 'member.role_changed', 'member.removed',
  'meeting.created', 'meeting.ended',
  'test',
];

interface Payload {
  workspaceId?: string;
  event?: EventName;
  taskId?: string;
  projectId?: string;
  eventId?: string;
  noteId?: string;
  meetingId?: string;
  detail?: string;
}

const EMOJI: Record<string, string> = {
  task: '📋',
  project: '📁',
  event: '📅',
  note: '📝',
  member: '👥',
  meeting: '🎥',
  test: '🔔',
};

function clean(value: unknown, max = 300): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export async function POST(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: Payload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  const workspaceId = clean(body.workspaceId, 64);
  const event = body.event;
  if (!workspaceId || !event || !ALLOWED_EVENTS.includes(event)) {
    return NextResponse.json({ sent: 0, skipped: true });
  }

  // Caller must be a member of the workspace.
  const { data: membership } = await db
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (!membership) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { data: workspace } = await db
    .from('workspaces')
    .select('id, name, slug, whatsapp_notifications_enabled, whatsapp_group_jid')
    .eq('id', workspaceId)
    .maybeSingle();
  if (!workspace) return NextResponse.json({ sent: 0, skipped: true });

  const groupJid = clean(workspace.whatsapp_group_jid, 128);
  const enabled = Boolean(workspace.whatsapp_notifications_enabled);
  if (!enabled || !groupJid) return NextResponse.json({ sent: 0, skipped: true });
  if (!whatsappRelayConfigured()) return NextResponse.json({ sent: 0, skipped: true, reason: 'not_configured' });

  const { data: actor } = await db
    .from('profiles')
    .select('full_name, email')
    .eq('id', user.id)
    .maybeSingle();
  const actorName = actor?.full_name || actor?.email || 'Teammate';

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/$/, '');
  const link = (path: string) => (appUrl ? `${appUrl}${path}` : path);
  const detail = clean(body.detail, 300);

  let emoji = '🔔';
  let action = '';
  let lines: string[] = [];
  let url = '';

  if (event === 'test') {
    emoji = EMOJI.test;
    action = 'WhatsApp notification test connected successfully.';
    lines = [`Workspace: *${workspace.name}*`];
  } else if (event.startsWith('task.')) {
    emoji = EMOJI.task;
    const taskId = clean(body.taskId, 64);
    type TaskRow = { title: string; task_number: number | null; status: string; assignee_id: string | null; due_date: string | null };
    let task: TaskRow | null = null;
    if (taskId) {
      const { data } = await db
        .from('tasks')
        .select('title, task_number, status, assignee_id, due_date')
        .eq('id', taskId)
        .eq('workspace_id', workspaceId)
        .maybeSingle();
      task = (data as TaskRow | null) ?? null;
    }
    if (!task && event !== 'task.deleted') return NextResponse.json({ sent: 0, skipped: true });

    const statusName = task?.status
      ? (await db.from('task_statuses').select('name').eq('workspace_id', workspaceId).eq('key', task.status).maybeSingle()).data?.name || task.status
      : '';
    const assigneeName = task?.assignee_id
      ? (await db.from('profiles').select('full_name, email').eq('id', task.assignee_id).maybeSingle()).data
      : null;

    switch (event) {
      case 'task.created': action = 'created a new task'; break;
      case 'task.updated': action = 'updated a task'; break;
      case 'task.status_changed': action = `moved a task to *${statusName}*`; break;
      case 'task.completed': action = 'completed a task'; break;
      case 'task.reopened': action = 'reopened a task'; break;
      case 'task.comment': action = 'commented on a task'; break;
      case 'task.deleted': action = 'deleted a task'; break;
    }
    if (task) {
      const ref = task.task_number ? `#${task.task_number} ` : '';
      lines.push(`*${ref}${task.title}*`);
      if (event === 'task.created' && assigneeName) {
        lines.push(`Assignee: ${assigneeName.full_name || assigneeName.email}`);
      }
      if (task.due_date && event !== 'task.comment') lines.push(`Due: ${task.due_date}`);
      if (task.task_number) url = link(`/${workspace.slug}/tasks/${task.task_number}`);
    } else if (detail) {
      lines.push(detail);
    }
    if (detail && event === 'task.comment') lines.push(`"${detail}"`);
  } else if (event.startsWith('project.')) {
    emoji = EMOJI.project;
    const projectId = clean(body.projectId, 64);
    type ProjectRow = { name: string };
    let project: ProjectRow | null = null;
    if (projectId) {
      const { data } = await db
        .from('projects')
        .select('name')
        .eq('id', projectId)
        .eq('workspace_id', workspaceId)
        .maybeSingle();
      project = (data as ProjectRow | null) ?? null;
    }
    if (!project && event !== 'project.deleted') return NextResponse.json({ sent: 0, skipped: true });
    action = event === 'project.created' ? 'created a new project'
      : event === 'project.updated' ? 'updated a project'
      : 'deleted a project';
    lines.push(`*${project?.name || detail || 'Project'}*`);
    if (projectId) url = link(`/${workspace.slug}/projects/${projectId}`);
  } else if (event.startsWith('event.')) {
    emoji = EMOJI.event;
    const eventId = clean(body.eventId, 64);
    type EventRow = { title: string; start_at: string };
    let ev: EventRow | null = null;
    if (eventId) {
      const { data } = await db
        .from('events')
        .select('title, start_at')
        .eq('id', eventId)
        .eq('workspace_id', workspaceId)
        .maybeSingle();
      ev = (data as EventRow | null) ?? null;
    }
    if (!ev && event !== 'event.deleted') return NextResponse.json({ sent: 0, skipped: true });
    action = event === 'event.created' ? 'created a new event'
      : event === 'event.updated' ? 'updated an event'
      : 'deleted an event';
    lines.push(`*${ev?.title || detail || 'Event'}*`);
    if (ev?.start_at) {
      const when = new Date(ev.start_at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
      lines.push(`Time: ${when} UTC+7`);
    }
    url = link(`/${workspace.slug}/calendar`);
  } else if (event.startsWith('note.')) {
    emoji = EMOJI.note;
    const noteId = clean(body.noteId, 64);
    type NoteRow = { title: string | null };
    let note: NoteRow | null = null;
    if (noteId) {
      const { data } = await db
        .from('notes')
        .select('title')
        .eq('id', noteId)
        .eq('workspace_id', workspaceId)
        .maybeSingle();
      note = (data as NoteRow | null) ?? null;
    }
    if (!note && event !== 'note.deleted') return NextResponse.json({ sent: 0, skipped: true });
    action = event === 'note.created' ? 'created a new note'
      : event === 'note.updated' ? 'updated a note'
      : 'deleted a note';
    lines.push(`*${note?.title || detail || 'Note'}*`);
    url = link(`/${workspace.slug}/notes`);
  } else if (event.startsWith('member.')) {
    emoji = EMOJI.member;
    action = event === 'member.invited' ? 'invited a new member'
      : event === 'member.role_changed' ? 'changed a member role'
      : 'removed a member';
    if (detail) lines.push(detail);
    url = link(`/${workspace.slug}/team`);
  } else if (event.startsWith('meeting.')) {
    emoji = EMOJI.meeting;
    const meetingId = clean(body.meetingId, 64);
    type MeetingRow = { title: string };
    let meeting: MeetingRow | null = null;
    if (meetingId) {
      const { data } = await db
        .from('meetings')
        .select('title')
        .eq('id', meetingId)
        .eq('workspace_id', workspaceId)
        .maybeSingle();
      meeting = (data as MeetingRow | null) ?? null;
    }
    if (!meeting && event !== 'meeting.ended') return NextResponse.json({ sent: 0, skipped: true });
    action = event === 'meeting.created' ? 'scheduled a meeting' : 'ended a meeting';
    lines.push(`*${meeting?.title || detail || 'Meeting'}*`);
    if (meetingId) url = link(`/${workspace.slug}/meetings/${meetingId}`);
  }

  const text = [
    `*Waw · ${workspace.name}*`,
    `${emoji} *${actorName}* ${action}`,
    ...lines,
    ...(url ? [url] : []),
  ].filter(Boolean).join('\n');

  const result = await sendWhatsAppMessage(groupJid, text);
  return NextResponse.json({ sent: result.ok ? 1 : 0, ...(result.ok ? {} : { error: result.error || 'send_failed' }) });
}
