'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { RichTextEditor, type RichTextValue } from '@/components/editor/RichTextEditor';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { notifyCollaborationEmail } from '@/lib/client/notify-email';
import { createClient } from '@/lib/db/client';
import { useCustomFields } from '@/lib/hooks/useCustomFields';
import { useTaskStatuses } from '@/lib/hooks/useTaskStatuses';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { taskPath } from '@/lib/tasks/meta';
import { extractMentionIds } from '@/lib/utils';
import type { Project, Task, TaskPriority } from '@/types';

export interface TaskMember { user_id: string; profile: { full_name: string | null; email: string; avatar_url?: string | null } | null }

export const TASK_SELECT =
  '*, assignee:assignee_id(full_name, avatar_url), creator:created_by(id, full_name, avatar_url, email), project:projects(name, color)';

export function NewTaskDialog({ open, onClose, onCreated, projects, members, status: preset, projectId: fixed }: {
  open: boolean; onClose: () => void; onCreated: (task: Task) => void; projects: Pick<Project, 'id' | 'name'>[]; members: TaskMember[];
  /** Column to add to, when started from one. */ status?: string; /** Project to add to, when started from one. */ projectId?: string;
}) {
  const db = createClient();
  const { currentWorkspace: ws, currentUser } = useWorkspaceStore();
  const { statuses } = useTaskStatuses(ws?.id);
  const { fields } = useCustomFields(ws?.id);
  const [title, setTitle] = useState('');
  const [project, setProject] = useState('');
  const [due, setDue] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('no_priority');
  const [assignee, setAssignee] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const description = useRef<RichTextValue>({ json: null, text: '' });
  const first = statuses.find((s) => s.key === 'todo')?.key ?? statuses[0]?.key ?? 'todo';

  useEffect(() => {
    if (!open) return;
    setTitle(''); setDue(''); setPriority('no_priority'); setValues({}); setStatus(preset ?? ''); setProject(fixed ?? '');
    setAssignee(ws?.default_assignee_id ?? currentUser?.id ?? '');
    description.current = { json: null, text: '' };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ws || !currentUser || !title.trim()) return;
    setBusy(true);
    try {
      let target = project || projects[0]?.id;
      if (!target) {
        const { data, error } = await db.from('projects').insert({ workspace_id: ws.id, name: 'General', created_by: currentUser.id }).select('id').single();
        if (error) throw error;
        target = data.id;
      }
      const { data, error } = await db.from('tasks').insert({
        workspace_id: ws.id, project_id: target, title: title.trim(), status: status || first, priority, due_date: due || null,
        assignee_id: assignee || null, created_by: currentUser.id, description: description.current.json, description_text: description.current.text || null,
      }).select(TASK_SELECT).single();
      if (error) throw error;
      const task = data as unknown as Task;

      const extra = Object.entries(values).filter(([, v]) => v.trim()).map(([field_id, value]) => ({ task_id: task.id, field_id, value }));
      if (extra.length) await db.from('task_custom_field_values').insert(extra);

      const by = currentUser.full_name || currentUser.email;
      const mentioned = extractMentionIds(description.current.json).filter((id) => id !== currentUser.id && id !== assignee);
      const notes = [
        ...(assignee && assignee !== currentUser.id ? [{ user_id: assignee, type: 'task_assigned', title: `New task: ${task.title}`, body: `Assigned by ${by}` }] : []),
        ...mentioned.map((user_id) => ({ user_id, type: 'mention', title: `${by} mentioned you`, body: task.title })),
      ];
      if (notes.length) await db.from('notifications').insert(notes.map((n) => ({ ...n, link: taskPath(ws.slug, task.task_number), actor_id: currentUser.id, workspace_id: ws.id })));
      if (mentioned.length) notifyCollaborationEmail({ workspaceId: ws.id, taskId: task.id, recipientIds: mentioned, kind: 'mention', taskTitle: task.title, location: 'description' });
      onCreated(task);
      onClose();
      toast.success('Task added');
    } catch {
      toast.error('The task could not be added.');
    } finally {
      setBusy(false);
    }
  };

  const people = members.filter((m) => m.profile);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader className="text-left"><DialogTitle>New task</DialogTitle><DialogDescription>Only the title is needed.</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Title" htmlFor="new-title"><Input id="new-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} required autoFocus placeholder="Send the invoice to Rina" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Due" htmlFor="new-due" optional><Input id="new-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
            <Field label="Priority" htmlFor="new-priority">
              <select id="new-priority" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)} className={selectClass}>
                <option value="no_priority">None</option><option value="urgent">Urgent</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
              </select>
            </Field>
            {!fixed && projects.length > 0 && <Field label="Project" htmlFor="new-project"><select id="new-project" value={project || projects[0].id} onChange={(e) => setProject(e.target.value)} className={selectClass}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
            <Field label="Status" htmlFor="new-status"><select id="new-status" value={status || first} onChange={(e) => setStatus(e.target.value)} className={selectClass}>{statuses.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}</select></Field>
            {people.length > 1 && <Field label="Assignee" htmlFor="new-assignee"><select id="new-assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)} className={selectClass}><option value="">Nobody</option>{people.map((m) => <option key={m.user_id} value={m.user_id}>{m.profile!.full_name || m.profile!.email}</option>)}</select></Field>}
            {fields.map((f) => (
              <Field key={f.id} label={f.name} htmlFor={`new-${f.id}`} optional>
                {f.field_type === 'select'
                  ? <select id={`new-${f.id}`} value={values[f.id] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))} className={selectClass}><option value="">Not set</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>
                  : <Input id={`new-${f.id}`} type={f.field_type} value={values[f.id] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))} />}
              </Field>
            ))}
          </div>
          <div>
            <p className="mb-1.5 text-sm font-semibold">Description <span className="font-normal text-muted-foreground">(optional)</span></p>
            <RichTextEditor content={null} placeholder="Details, links, @ to mention" showToolbar={false} onChange={(v) => { description.current = v; }} mentionUsers={people.map((m) => ({ id: m.user_id, label: m.profile!.full_name || m.profile!.email }))} className="border border-input text-sm" />
          </div>
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" loading={busy} disabled={!title.trim()}>Add task</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
