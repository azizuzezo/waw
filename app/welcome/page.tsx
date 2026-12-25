'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { createClient } from '@/lib/db/client';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { slugify } from '@/lib/utils';
import type { Profile, Workspace } from '@/types';

const INVITE_ERRORS: [string, string][] = [
  ['expired', 'This invitation has expired. Ask for a new one.'],
  ['already accepted', 'This invitation has already been used.'],
  ['different email', 'This invitation was sent to another email address.'],
  ['not found', 'No invitation matches that link.'],
];

/** First visit: a name and a workspace, or an invitation. Nothing else. */
export default function WelcomePage() {
  const db = createClient();
  const router = useRouter();
  const { setCurrentWorkspace, setWorkspaces, setCurrentUser } = useWorkspaceStore();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [workspace, setWorkspace] = useState('');
  const [invite, setInvite] = useState('');
  const [joining, setJoining] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await db.auth.getUser();
      if (!user) { router.replace('/login'); return; }
      const { data: member } = await db.from('workspace_members').select('workspaces(slug)').eq('user_id', user.id).limit(1);
      const slug = (member?.[0] as unknown as { workspaces?: { slug: string } })?.workspaces?.slug;
      if (slug) { router.replace(`/${slug}/dashboard`); return; }
      const { data } = await db.from('profiles').select('*').eq('id', user.id).single();
      const first = (data?.full_name ?? '').split(' ')[0];
      setProfile(data as Profile);
      setName(data?.full_name ?? '');
      setWorkspace(first ? `${first}'s space` : 'My space');
    })();
  }, [db, router]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    try {
      if (name.trim() !== profile.full_name) {
        const { error } = await db.from('profiles').update({ full_name: name.trim() }).eq('id', profile.id);
        if (error) throw error;
      }
      const slug = `${slugify(workspace) || 'space'}-${crypto.randomUUID().slice(0, 5)}`;
      const { data, error } = await db.from('workspaces').insert({ name: workspace.trim(), slug, owner_id: profile.id }).select().single();
      if (error) throw error;
      const { error: joinError } = await db.from('workspace_members').insert({ workspace_id: data.id, user_id: profile.id, role: 'owner' });
      if (joinError) throw joinError;
      setCurrentUser({ ...profile, full_name: name.trim() });
      setWorkspaces([data as Workspace]);
      setCurrentWorkspace(data as Workspace);
      router.replace(`/${data.slug}/dashboard`);
    } catch {
      toast.error('Your space could not be created. Please try again.');
      setBusy(false);
    }
  };
  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const token = invite.trim().split('/invite/').pop()!.split(/[?#/]/)[0];
    const { data, error } = await db.rpc('accept_invitation', { invite_token: token });
    if (error) {
      toast.error(INVITE_ERRORS.find(([key]) => error.message.includes(key))?.[1] ?? 'You could not join. Please try again.');
      setBusy(false);
      return;
    }
    const { data: ws } = await db.from('workspaces').select('slug').eq('id', data as string).single();
    router.replace(ws ? `/${ws.slug}/dashboard` : '/dashboard');
  };

  return (
    <div className="flex min-h-dvh flex-col bg-canvas p-2">
      <main className="flex flex-1 flex-col rounded-2xl border bg-background px-6">
        <div className="flex h-20 items-center"><Logo height={32} priority /></div>
        <div className="flex flex-1 items-center justify-center pb-24">
          {!profile ? <Spinner className="size-6 text-primary" label="Loading" /> : (
            <div className="w-full max-w-sm">
              <h1 className="text-3xl font-bold leading-tight">{joining ? 'Join a team' : 'Where should things go?'}</h1>
              <p className="mt-2 text-[15px] text-muted-foreground">{joining ? 'Paste the link from your invitation.' : 'A space holds your tasks, papers and notes. Use it alone or invite people later.'}</p>
              {joining ? (
                <form onSubmit={join} className="mt-7 space-y-4">
                  <Field label="Invitation link" htmlFor="invite"><Input id="invite" value={invite} onChange={(e) => setInvite(e.target.value)} required autoFocus placeholder="https://waw.ai.id/invite/..." /></Field>
                  <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!invite.trim()}>Join</Button>
                </form>
              ) : (
                <form onSubmit={create} className="mt-7 space-y-4">
                  <Field label="Your name" htmlFor="name"><Input id="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} autoComplete="name" /></Field>
                  <Field label="Name of your space" htmlFor="space"><Input id="space" value={workspace} onChange={(e) => setWorkspace(e.target.value)} required maxLength={80} /></Field>
                  <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!name.trim() || !workspace.trim()}>Open my space</Button>
                </form>
              )}
              <button type="button" onClick={() => setJoining(!joining)} disabled={busy} className="mt-4 h-11 rounded-lg text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {joining ? 'Create my own space instead' : 'I was invited to a team'}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
