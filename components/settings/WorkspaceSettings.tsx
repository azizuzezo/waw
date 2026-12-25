'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Section } from '@/components/settings/Section';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, fieldClass, selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { createClient } from '@/lib/db/client';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { slugify } from '@/lib/utils';
import type { WorkspaceMember } from '@/types';

export function WorkspaceSettings({ members, isAdmin, isOwner }: { members: WorkspaceMember[]; isAdmin: boolean; isOwner: boolean }) {
  const db = createClient();
  const router = useRouter();
  const { currentWorkspace: ws, currentUser, workspaces, setCurrentWorkspace, setWorkspaces } = useWorkspaceStore();
  const [name, setName] = useState(ws?.name ?? '');
  const [about, setAbout] = useState(ws?.description ?? '');
  const [slug, setSlug] = useState(ws?.slug ?? '');
  const [assignee, setAssignee] = useState(ws?.default_assignee_id ?? '');
  const [newOwner, setNewOwner] = useState('');
  const [asking, setAsking] = useState<'leave' | 'transfer' | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  if (!ws || !currentUser) return null;
  const others = members.filter((m) => m.user_id !== currentUser.id);
  const nameOf = (m?: WorkspaceMember) => m?.profile?.full_name || m?.profile?.email || '';

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await db.from('workspaces')
      .update({ name: name.trim(), description: about.trim() || null, slug: slugify(slug) || ws.slug, default_assignee_id: assignee || null })
      .eq('id', ws.id).select().single();
    setBusy(false);
    if (error) { toast.error(error.code === '23505' ? 'That address is taken. Try another.' : 'The workspace could not be saved.'); return; }
    setCurrentWorkspace(data);
    setWorkspaces(workspaces.map((w) => (w.id === ws.id ? data : w)));
    setSlug(data.slug);
    toast.success('Workspace saved');
    if (data.slug !== ws.slug) router.replace(`/${data.slug}/settings?tab=workspace`);
  };
  const transfer = async () => {
    setBusy(true);
    const { error } = await db.rpc('transfer_workspace_ownership', { ws_id: ws.id, new_owner_id: newOwner });
    setBusy(false);
    if (error) { toast.error('Ownership could not be transferred.'); return; }
    setCurrentWorkspace({ ...ws, owner_id: newOwner });
    setAsking(null);
    toast.success(`${nameOf(others.find((m) => m.user_id === newOwner))} owns this workspace now`);
  };
  const leave = async () => {
    setBusy(true);
    const { error } = isOwner
      ? await db.from('workspaces').delete().eq('id', ws.id)
      : await db.from('workspace_members').delete().eq('workspace_id', ws.id).eq('user_id', currentUser.id);
    setBusy(false);
    if (error) { toast.error(isOwner ? 'The workspace could not be deleted.' : 'You could not leave the workspace.'); return; }
    const rest = workspaces.filter((w) => w.id !== ws.id);
    setWorkspaces(rest);
    setCurrentWorkspace(rest[0] ?? null);
    router.replace(rest[0] ? `/${rest[0].slug}/dashboard` : '/welcome');
  };

  return (
    <div>
      <Section title="Workspace" description={isAdmin ? 'Shared by everyone who works here.' : 'Only admins can change these.'}>
        <form onSubmit={save}>
          <fieldset disabled={!isAdmin || busy} className="space-y-4">
            <Field label="Name" htmlFor="ws-name"><Input id="ws-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} /></Field>
            <Field label="What it is for" htmlFor="ws-about" optional><textarea id="ws-about" value={about} onChange={(e) => setAbout(e.target.value)} rows={2} maxLength={300} className={fieldClass} /></Field>
            <Field label="Web address" htmlFor="ws-slug" hint="Old links stop working when you change it.">
              <div className="flex items-center rounded-lg border border-input bg-background pl-3 text-sm focus-within:ring-2 focus-within:ring-ring">
                <span className="text-muted-foreground">waw.ai.id/</span>
                <input id="ws-slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} required className="h-10 min-w-0 flex-1 bg-transparent pr-3 outline-none focus-visible:outline-none" />
              </div>
            </Field>
            <Field label="Give new tasks to" htmlFor="ws-assignee">
              <select id="ws-assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)} className={selectClass}>
                <option value="">Nobody</option>{members.map((m) => <option key={m.user_id} value={m.user_id}>{nameOf(m)}</option>)}
              </select>
            </Field>
            {isAdmin && <Button type="submit" loading={busy && !asking} disabled={!name.trim()}>Save workspace</Button>}
          </fieldset>
        </form>
      </Section>

      {isOwner && others.length > 0 && (
        <Section title="Hand it over" description="The new owner gets full control. You stay as an admin.">
          <div className="flex flex-wrap gap-2">
            <select aria-label="New owner" value={newOwner} onChange={(e) => setNewOwner(e.target.value)} className={`${selectClass} sm:w-64`}>
              <option value="">Choose a teammate</option>{others.map((m) => <option key={m.user_id} value={m.user_id}>{nameOf(m)}</option>)}
            </select>
            <Button variant="outline" disabled={!newOwner} onClick={() => setAsking('transfer')}>Transfer ownership</Button>
          </div>
        </Section>
      )}

      <Section title={isOwner ? 'Delete workspace' : 'Leave workspace'} description={isOwner ? 'Removes every task, note, event and document in it, for everyone.' : 'You lose access until someone invites you again.'}>
        <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => { setTyped(''); setAsking('leave'); }}>{isOwner ? 'Delete this workspace' : 'Leave this workspace'}</Button>
      </Section>

      <Dialog open={!!asking} onOpenChange={(open) => !open && !busy && setAsking(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle>{asking === 'transfer' ? 'Transfer ownership?' : isOwner ? `Delete ${ws.name}?` : `Leave ${ws.name}?`}</DialogTitle>
            <DialogDescription>
              {asking === 'transfer' ? `${nameOf(others.find((m) => m.user_id === newOwner))} will own ${ws.name}. Only they can give it back.`
                : isOwner ? 'This cannot be undone. Type the workspace name to confirm.' : 'Tasks assigned to you stay in the workspace.'}
            </DialogDescription>
          </DialogHeader>
          {asking === 'leave' && isOwner && <Input aria-label="Workspace name" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={ws.name} autoFocus />}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAsking(null)} disabled={busy}>Cancel</Button>
            {asking === 'transfer' ? <Button onClick={transfer} loading={busy}>Transfer</Button>
              : <Button variant="destructive" onClick={leave} loading={busy} disabled={isOwner && typed.trim() !== ws.name.trim()}>{isOwner ? 'Delete everything' : 'Leave'}</Button>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
