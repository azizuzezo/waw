'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, fieldClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { createClient } from '@/lib/db/client';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';
import type { Project } from '@/types';

const COLORS = { Blue: '#106CD8', Teal: '#0D9588', Amber: '#B7791F', Violet: '#7C4DDB', Red: '#C8322B', Slate: '#53617A' };

/** Creates a project, or edits the one it is given. */
export function ProjectDialog({ open, project, onClose, onSaved }: { open: boolean; project?: Project | null; onClose: () => void; onSaved: (p: Project) => void }) {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const [name, setName] = useState('');
  const [about, setAbout] = useState('');
  const [color, setColor] = useState(COLORS.Blue);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) { setName(project?.name ?? ''); setAbout(project?.description ?? ''); setColor(project?.color ?? COLORS.Blue); }
  }, [open, project]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const values = { name: name.trim(), description: about.trim() || null, color };
    const { data, error } = project
      ? await db.from('projects').update(values).eq('id', project.id).select().single()
      : await db.from('projects').insert({ ...values, workspace_id: currentWorkspace!.id, created_by: currentUser!.id }).select().single();
    setBusy(false);
    if (error) { toast.error('The project could not be saved.'); return; }
    onSaved(data as Project);
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader className="text-left"><DialogTitle>{project ? 'Edit project' : 'New project'}</DialogTitle><DialogDescription>A place for tasks that belong together.</DialogDescription></DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <Field label="Name" htmlFor="project-name"><Input id="project-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoFocus placeholder="House move" /></Field>
          <Field label="What it is for" htmlFor="project-about" optional><textarea id="project-about" value={about} onChange={(e) => setAbout(e.target.value)} rows={2} maxLength={300} className={fieldClass} /></Field>
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">Color</legend>
            <div className="flex gap-1">
              {Object.entries(COLORS).map(([label, value]) => (
                <label key={value} title={label} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                  <input type="radio" name="project-color" className="sr-only" checked={color === value} onChange={() => setColor(value)} aria-label={label} />
                  <span className={cn('h-6 w-6 rounded-md', color === value && 'ring-2 ring-foreground ring-offset-2 ring-offset-card')} style={{ background: value }} />
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" loading={busy} disabled={!name.trim()}>{project ? 'Save project' : 'Create project'}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
