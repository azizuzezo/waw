'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Section } from '@/components/settings/Section';
import { Button } from '@/components/ui/button';
import { selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { createClient } from '@/lib/db/client';
import { useCustomFields } from '@/lib/hooks/useCustomFields';
import { useTaskStatuses } from '@/lib/hooks/useTaskStatuses';
import { cn } from '@/lib/utils';
import type { TaskFieldType, TaskStatusDef } from '@/types';

const COLORS = ['#9CA3AF', '#0EA5E9', '#F59E0B', '#8B5CF6', '#10B981', '#EF4444', '#EC4899', '#106CD8'];
const TYPES: Record<TaskFieldType, string> = { text: 'Text', number: 'Number', date: 'Date', select: 'Choice' };

export function BoardSettings({ workspaceId }: { workspaceId: string }) {
  const db = createClient();
  const { statuses, reload } = useTaskStatuses(workspaceId);
  const { fields, reload: reloadFields } = useCustomFields(workspaceId);
  const [column, setColumn] = useState('');
  const [field, setField] = useState<{ name: string; type: TaskFieldType; options: string }>({ name: '', type: 'text', options: '' });
  const [busy, setBusy] = useState(false);

  const run = async (query: PromiseLike<{ error: { code?: string } | null }>, failure: string, after: () => void) => {
    setBusy(true);
    const { error } = await query;
    setBusy(false);
    if (error) toast.error(failure);
    else after();
    return !error;
  };
  const next = (list: { position: number }[]) => Math.max(-1, ...list.map((x) => x.position)) + 1;

  const addColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = column.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `col_${Date.now()}`;
    if (await run(db.from('task_statuses').insert({ workspace_id: workspaceId, key, name: column.trim(), color: COLORS[statuses.length % COLORS.length], position: next(statuses), is_done: false }), 'A column with that name already exists.', reload)) setColumn('');
  };
  const removeColumn = async (c: TaskStatusDef) => {
    const { count } = await db.from('tasks').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('status', c.key);
    if (count) { toast.error(`Move the ${count} ${count === 1 ? 'task' : 'tasks'} out of ${c.name} first.`); return; }
    await run(db.from('task_statuses').delete().eq('id', c.id), 'The column could not be deleted.', reload);
  };
  const swap = async (i: number, by: number) => {
    const [a, b] = [statuses[i], statuses[i + by]];
    setBusy(true);
    const results = await Promise.all([db.from('task_statuses').update({ position: b.position }).eq('id', a.id), db.from('task_statuses').update({ position: a.position }).eq('id', b.id)]);
    setBusy(false);
    if (results.some((r) => r.error)) toast.error('The order could not be changed.');
    void reload();
  };
  const addField = async (e: React.FormEvent) => {
    e.preventDefault();
    const options = field.type === 'select' ? field.options.split(',').map((o) => o.trim()).filter(Boolean) : [];
    if (field.type === 'select' && !options.length) { toast.error('Write at least one choice.'); return; }
    if (await run(db.from('task_custom_fields').insert({ workspace_id: workspaceId, name: field.name.trim(), field_type: field.type, options, position: next(fields) }), 'The field could not be added.', reloadFields)) setField({ name: '', type: 'text', options: '' });
  };

  return (
    <div>
      <Section title="Columns" description="The steps a task goes through. Tasks in a finished column count as done.">
        <ul className="divide-y border-y">
          {statuses.map((c, i) => (
            <li key={c.id} className="flex items-center gap-1 py-1.5">
              <span className="mr-2 h-3 w-3 shrink-0 rounded-[4px]" style={{ background: c.color }} aria-hidden />
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{c.name}</span>
              <label className="mr-2 flex h-10 items-center gap-2 text-sm text-muted-foreground"><input type="checkbox" className="h-4 w-4 accent-primary" checked={c.is_done} disabled={busy} onChange={() => run(db.from('task_statuses').update({ is_done: !c.is_done }).eq('id', c.id), 'The column could not be changed.', reload)} /> Finished</label>
              <IconButton label={`Move ${c.name} up`} disabled={busy || i === 0} onClick={() => swap(i, -1)}><ArrowUp className="h-4 w-4" aria-hidden /></IconButton>
              <IconButton label={`Move ${c.name} down`} disabled={busy || i === statuses.length - 1} onClick={() => swap(i, 1)}><ArrowDown className="h-4 w-4" aria-hidden /></IconButton>
              <IconButton label={c.key === 'cancelled' ? 'The Cancelled column is used when cancelling tasks' : `Delete ${c.name}`} danger disabled={busy || statuses.length === 1 || c.key === 'cancelled'} onClick={() => removeColumn(c)}><Trash2 className="h-4 w-4" aria-hidden /></IconButton>
            </li>
          ))}
        </ul>
        <form onSubmit={addColumn} className="flex gap-2">
          <Input aria-label="New column" value={column} onChange={(e) => setColumn(e.target.value)} placeholder="Waiting for reply" maxLength={40} />
          <Button type="submit" variant="outline" disabled={busy || !column.trim()}><Plus aria-hidden /> Add column</Button>
        </form>
      </Section>
      <Section title="Extra task fields" description="Shown on every task, for things like cost or location.">
        {fields.length > 0 && (
          <ul className="divide-y border-y">
            {fields.map((f) => (
              <li key={f.id} className="flex items-center gap-3 py-1.5">
                <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{f.name}</span><span className="block truncate text-[13px] text-muted-foreground">{TYPES[f.field_type]}{f.field_type === 'select' && `: ${f.options.join(', ')}`}</span></span>
                <IconButton label={`Delete ${f.name}`} danger disabled={busy} onClick={() => run(db.from('task_custom_fields').delete().eq('id', f.id), 'The field could not be deleted.', reloadFields)}><Trash2 className="h-4 w-4" aria-hidden /></IconButton>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addField} className="space-y-2">
          <div className="flex gap-2">
            <Input aria-label="Field name" value={field.name} onChange={(e) => setField({ ...field, name: e.target.value })} placeholder="Cost" maxLength={60} />
            <select aria-label="Field type" value={field.type} onChange={(e) => setField({ ...field, type: e.target.value as TaskFieldType })} className={cn(selectClass, 'w-32')}>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </div>
          {field.type === 'select' && <Input aria-label="Choices" value={field.options} onChange={(e) => setField({ ...field, options: e.target.value })} placeholder="Small, Medium, Large" />}
          <Button type="submit" variant="outline" disabled={busy || !field.name.trim()}><Plus aria-hidden /> Add field</Button>
        </form>
      </Section>
    </div>
  );
}

function IconButton({ label, danger, disabled, onClick, children }: { label: string; danger?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className={cn('flex h-10 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', danger ? 'hover:text-destructive' : 'hover:text-foreground')}>{children}</button>;
}
