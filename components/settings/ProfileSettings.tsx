'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Section } from '@/components/settings/Section';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Field, fieldClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { createClient } from '@/lib/db/client';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { getInitials } from '@/lib/utils';

export function ProfileSettings() {
  const db = createClient();
  const { currentUser, setCurrentUser } = useWorkspaceStore();
  const [name, setName] = useState(currentUser?.full_name ?? '');
  const [bio, setBio] = useState(currentUser?.bio ?? '');
  const [busy, setBusy] = useState<'photo' | 'save' | null>(null);
  if (!currentUser) return null;

  const update = async (patch: object, done: string) => {
    const { data, error } = await db.from('profiles').update(patch).eq('id', currentUser.id).select().single();
    if (error) throw error;
    setCurrentUser(data);
    toast.success(done);
  };
  const photo = async (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) || file.size > 2 * 1024 * 1024) { toast.error('Use a JPG, PNG, WebP or GIF under 2 MB.'); return; }
    setBusy('photo');
    try {
      const path = `${currentUser.id}/avatar-${Date.now()}.${file.type.split('/')[1]}`;
      const { error } = await db.storage.from('avatars').upload(path, file);
      if (error) throw error;
      await update({ avatar_url: db.storage.from('avatars').publicUrl(path) }, 'Photo updated');
    } catch { toast.error('The photo could not be saved.'); } finally { setBusy(null); }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('save');
    try { await update({ full_name: name.trim(), bio: bio.trim() || null }, 'Profile saved'); } catch { toast.error('Your profile could not be saved.'); } finally { setBusy(null); }
  };

  return (
    <Section title="Your profile" description="What teammates see, and the name Waw uses for you.">
      <div className="flex items-center gap-4">
        <Avatar className="h-16 w-16"><AvatarImage src={currentUser.avatar_url || ''} alt="" /><AvatarFallback className="text-lg">{getInitials(currentUser.full_name || currentUser.email)}</AvatarFallback></Avatar>
        <div>
          <Button asChild variant="outline" size="sm" className="h-9 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
            <label>{busy === 'photo' ? 'Uploading' : 'Change photo'}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" disabled={!!busy} onChange={(e) => { void photo(e.target.files?.[0]); e.target.value = ''; }} /></label>
          </Button>
          <p className="mt-1.5 break-all text-sm text-muted-foreground">{currentUser.email}</p>
        </div>
      </div>
      <form onSubmit={save} className="space-y-4">
        <Field label="Name" htmlFor="name"><Input id="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} autoComplete="name" /></Field>
        <Field label="About you" htmlFor="bio" optional><textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={500} className={fieldClass} /></Field>
        <Button type="submit" loading={busy === 'save'} disabled={!name.trim() || !!busy}>Save profile</Button>
      </form>
    </Section>
  );
}
