import 'server-only';
import { sql } from '@/lib/db/admin';
import { getHub } from '@/lib/hub';

export const REPEATS = ['none', 'daily', 'weekly', 'monthly'] as const;
export type Repeat = (typeof REPEATS)[number];

export interface NewReminder {
  userId: string;
  workspaceId: string;
  title: string;
  note?: string | null;
  at: Date;
  repeat?: Repeat;
  documentId?: string | null;
  taskId?: string | null;
  eventId?: string | null;
  resolutionId?: string | null;
}

/** Callers must have checked that the user belongs to the workspace. */
export async function createReminder(r: NewReminder): Promise<string> {
  const [row] = await sql`
    INSERT INTO reminders (user_id, workspace_id, title, note, remind_at, repeat, document_id, task_id, event_id, resolution_id)
    VALUES (${r.userId}, ${r.workspaceId}, ${r.title.slice(0, 200)}, ${r.note?.slice(0, 1000) ?? null}, ${r.at},
      ${r.repeat ?? 'none'}, ${r.documentId ?? null}, ${r.taskId ?? null}, ${r.eventId ?? null}, ${r.resolutionId ?? null})
    RETURNING id`;
  await wake(r.at);
  return row.id;
}

/** Makes sure the sender runs at that moment. An hourly check covers failures. */
export async function wake(at: Date) {
  try {
    await getHub()?.wake(at.getTime());
  } catch (error) {
    console.error('[hub] wake', error);
  }
}
