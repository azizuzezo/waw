'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { CopyButton } from '@/components/tools/ToolOutput';
import { DeleteRequestsPanel } from '@/components/team/DeleteRequestsPanel';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Block } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/client/api';
import { createClient } from '@/lib/db/client';
import { usePresence } from '@/lib/hooks/usePresence';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn, getInitials } from '@/lib/utils';
import type { WorkspaceInvitation, WorkspaceMember, WorkspaceRole } from '@/types';

const ROLES = { admin: 'Admin', member: 'Member', viewer: 'Viewer' } as const;
const ROLE_LABEL: Record<string, string> = { owner: 'Owner', admin: 'Admin', member: 'Member', viewer: 'Viewer' };

export default function TeamPage() {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const workspaceId = currentWorkspace?.id;
  const online = usePresence('team');
  const [members, setMembers] = useState<WorkspaceMember[] | null>(null);
  const [invites, setInvites] = useState<WorkspaceInvitation[]>([]);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<keyof typeof ROLES>('member');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<WorkspaceMember | null>(null);
  const mine = members?.find((m) => m.user_id === currentUser?.id)?.role;
  const isAdmin = mine === 'admin' || mine === 'owner';

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const [m, i] = await Promise.all([
      db.from('workspace_members').select('*, profile:profiles(*)').eq('workspace_id', workspaceId).order('joined_at'),
      db.from('workspace_invitations').select('*').eq('workspace_id', workspaceId).is('accepted_at', null).order('created_at', { ascending: false }),
    ]);
    setFailed(!!m.error);
    if (m.data) setMembers(m.data as WorkspaceMember[]);
    setInvites((i.data as WorkspaceInvitation[]) ?? []);
  }, [db, workspaceId]);
  useEffect(() => { void load(); }, [load]);
  useRealtimeRefresh([{ table: 'workspace_members', filter: `workspace_id=eq.${workspaceId}` }, { table: 'workspace_invitations', filter: `workspace_id=eq.${workspaceId}` }], load, !!workspaceId);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data, error } = await db.from('workspace_invitations')
        .insert({ workspace_id: workspaceId, email: email.trim().toLowerCase(), role, invited_by: currentUser!.id }).select('*').single();
      if (error) throw error;
      setInvites((prev) => [data as WorkspaceInvitation, ...prev]);
      const { sent } = await api<{ sent: number }>('/api/invitations/send', { invitations: [{ token: data.token }] }).catch(() => ({ sent: 0 }));
      if (sent) toast.success(`Invitation sent to ${data.email}`);
      else toast.info('The invitation is ready, but the email was not sent. Copy the link below and share it.');
      setOpen(false);
      setEmail('');
    } catch {
      toast.error('The invitation could not be created.');
    } finally {
      setBusy(false);
    }
  };
  const changeRole = async (m: WorkspaceMember, next: WorkspaceRole) => {
    setMembers((prev) => prev?.map((x) => (x.id === m.id ? { ...x, role: next } : x)) ?? null);
    const { error } = await db.from('workspace_members').update({ role: next }).eq('id', m.id);
    if (error) { toast.error('The role could not be changed.'); void load(); }
  };
  const remove = async () => {
    setBusy(true);
    const { error } = await db.from('workspace_members').delete().eq('id', removing!.id);
    setBusy(false);
    if (error) toast.error('They could not be removed.');
    setRemoving(null);
    void load();
  };
  const cancel = async (id: string) => {
    setInvites((prev) => prev.filter((i) => i.id !== id));
    const { error } = await db.from('workspace_invitations').delete().eq('id', id);
    if (error) { toast.error('The invitation could not be cancelled.'); void load(); }
  };
  const nameOf = (m: WorkspaceMember) => m.profile?.full_name || m.profile?.email || 'Teammate';

  return (
    <div className="pb-3">
      <PageHeader title="Team" description={`People who share ${currentWorkspace?.name ?? 'this workspace'}.`} />
      {failed && !members && <p role="alert" className="rounded-3xl bg-muted p-6">The team could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>}
      {!members && !failed && <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-64 rounded-4xl" />)}</div>}
      {members && (
        <ul className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(19rem,1fr))] sm:gap-4">
          {members.map((m, i) => {
            const me = m.user_id === currentUser?.id;
            const here = me || online.some((o) => o.userId === m.user_id);
            const editable = isAdmin && m.role !== 'owner' && !me;
            return (
              <Block key={m.id} as="li" tone={me ? 'sun' : 'fog'} order={Math.min(i, 8)} className="flex min-h-64 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <Avatar className="h-20 w-20 rounded-3xl"><AvatarImage src={m.profile?.avatar_url || ''} alt="" /><AvatarFallback className="rounded-3xl bg-foreground text-2xl font-semibold text-background">{getInitials(nameOf(m))}</AvatarFallback></Avatar>
                  {here && <span className="flex items-center gap-2 text-sm font-semibold"><span className="h-2.5 w-2.5 rounded-full bg-[#1E9E6A]" aria-hidden />Here now</span>}
                </div>
                <p className="mt-auto truncate pt-6 text-2xl font-semibold tracking-[-0.035em]">{nameOf(m)}{me && ' (you)'}</p>
                <p className="truncate text-[15px] text-muted-foreground">{m.profile?.email}</p>
                <div className="mt-4 flex h-11 items-center gap-1.5">
                  {editable ? (
                    <>
                      <select aria-label={`Role of ${nameOf(m)}`} value={m.role} onChange={(e) => changeRole(m, e.target.value as WorkspaceRole)} className={cn(selectClass, 'w-32')}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                      <Button size="icon" variant="ghost" aria-label={`Remove ${nameOf(m)}`} onClick={() => setRemoving(m)}><Trash2 aria-hidden /></Button>
                    </>
                  ) : <span className="font-semibold">{ROLE_LABEL[m.role] ?? m.role}</span>}
                </div>
              </Block>
            );
          })}
          {isAdmin && (
            <Block as="li" tone="blue" order={Math.min(members.length, 8)} className="flex min-h-64 flex-col">
              <p className="display max-w-[9em] text-4xl">Some things go faster with two.</p>
              <Button size="lg" className="mt-auto self-start" onClick={() => setOpen(true)}><Plus aria-hidden /> Invite someone</Button>
            </Block>
          )}
        </ul>
      )}
      {isAdmin && workspaceId && <DeleteRequestsPanel workspaceId={workspaceId} />}
      {invites.length > 0 && (
        <Block tone="fog" className="mt-3 sm:mt-4">
          <h2 className="text-2xl font-semibold tracking-[-0.035em]">Waiting for an answer</h2>
          <ul className="mt-2 divide-y divide-border">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{i.email}</span><span className="block text-sm capitalize text-muted-foreground">{i.role}</span></span>
                <CopyButton text={typeof window === 'undefined' ? '' : `${window.location.origin}/invite/${i.token}`} label="Copy link" />
                {isAdmin && <Button size="sm" variant="ghost" className="h-9" onClick={() => cancel(i.id)}>Cancel</Button>}
              </li>
            ))}
          </ul>
        </Block>
      )}
      <Dialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
        <DialogContent className="max-w-md">
          <DialogHeader className="text-left"><DialogTitle>Invite someone</DialogTitle><DialogDescription>They sign in with the Google account for this email address.</DialogDescription></DialogHeader>
          <form onSubmit={invite} className="space-y-4">
            <Field label="Email" htmlFor="invite-email"><Input id="invite-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></Field>
            <Field label="Role" htmlFor="invite-role" hint={{ admin: 'Can manage people and settings, approve deletes, and delete.', member: 'Can add and change work data, cancel it, and ask an admin to delete.', viewer: 'Read-only: can look, cannot change anything.' }[role]}>
              <select id="invite-role" value={role} onChange={(e) => setRole(e.target.value as keyof typeof ROLES)} className={selectClass}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </Field>
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button><Button type="submit" loading={busy} disabled={!email.trim()}>Send invitation</Button></div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={!!removing} onOpenChange={(o) => !o && !busy && setRemoving(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-left"><DialogTitle>Remove {removing && nameOf(removing)}?</DialogTitle><DialogDescription>They lose access right away. Their tasks stay.</DialogDescription></DialogHeader>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setRemoving(null)} disabled={busy}>Keep</Button><Button variant="destructive" onClick={remove} loading={busy}>Remove</Button></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
