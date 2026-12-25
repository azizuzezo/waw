'use client';

import { createClient } from '@/lib/db/client';
import type { TaskPriority } from '@/types';

export interface TaskInput {
  title: string; detail?: string | null; dueDate?: string | null; priority?: TaskPriority; assigneeId?: string | null;
}

/** Tiptap JSON for plain text, one paragraph per line. */
export const textDoc = (text: string) => ({
  type: 'doc',
  content: text.split('\n').map((line) => ({ type: 'paragraph', ...(line.trim() && { content: [{ type: 'text', text: line }] }) })),
});

/** Adds tasks to a project, or to the first active one (made if missing). */
export async function addTasks(who: { workspaceId: string; userId: string }, tasks: TaskInput[], projectId?: string) {
  const db = createClient();
  let target = projectId;
  if (!target) {
    const { data } = await db.from('projects').select('id').eq('workspace_id', who.workspaceId).eq('status', 'active').order('created_at').limit(1);
    target = data?.[0]?.id;
  }
  if (!target) {
    const { data, error } = await db.from('projects')
      .insert({ workspace_id: who.workspaceId, name: 'General', created_by: who.userId }).select('id').single();
    if (error) throw error;
    target = data.id;
  }
  const { data: columns } = await db.from('task_statuses').select('key,is_done').eq('workspace_id', who.workspaceId).order('position');
  const open = (columns ?? []).filter((c) => !c.is_done);
  const status = open.find((c) => c.key === 'todo')?.key ?? open[0]?.key ?? 'todo';
  const { data, error } = await db.from('tasks').insert(tasks.map((t) => ({
    workspace_id: who.workspaceId, project_id: target, title: t.title.trim(), status, created_by: who.userId,
    description_text: t.detail || null, description: t.detail ? textDoc(t.detail) : null,
    priority: t.priority ?? 'no_priority', due_date: t.dueDate || null,
    assignee_id: t.assigneeId === undefined ? who.userId : t.assigneeId,
  }))).select('id,title,task_number,assignee_id');
  if (error) throw error;
  return data as { id: string; title: string; task_number: number; assignee_id: string | null }[];
}

export async function saveNote(who: { workspaceId: string; userId: string }, title: string, text: string): Promise<string> {
  const { data, error } = await createClient().from('notes')
    .insert({ workspace_id: who.workspaceId, title: title.slice(0, 200), content: textDoc(text), content_text: text, created_by: who.userId })
    .select('id').single();
  if (error) throw error;
  return data.id;
}

export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** CSV that spreadsheets open correctly and never run as a formula. */
export const toCsv = (rows: (string | number | null)[][]) =>
  '\uFEFF' + rows.map((row) => row.map((cell) => {
    let text = String(cell ?? '');
    if (/^[=@\t\r]|^[+-](?![\d.,\s]*$)/.test(text)) text = `'${text}`;
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }).join(',')).join('\r\n');
