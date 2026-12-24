'use client';

export type WhatsAppNotifyEvent =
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
  | 'meeting.ended';

export interface WhatsAppNotifyInput {
  workspaceId: string;
  event: WhatsAppNotifyEvent;
  taskId?: string;
  projectId?: string;
  eventId?: string;
  noteId?: string;
  meetingId?: string;
  detail?: string;
}

/**
 * Fire-and-forget trigger for workspace WhatsApp group notifications.
 * The server verifies membership, reads the workspace's group config and
 * builds the message from the database — failures never block the action.
 */
export function notifyWhatsAppUpdate(input: WhatsAppNotifyInput): void {
  fetch('/api/notifications/whatsapp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  }).catch(() => {});
}
