'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Section } from '@/components/settings/Section';
import { CopyButton } from '@/components/tools/ToolOutput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { generateApiKey } from '@/lib/apiKeys';
import { createClient } from '@/lib/db/client';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { formatRelativeTime } from '@/lib/utils';
import type { ApiKey } from '@/types';

export function ApiSettings({ workspaceId }: { workspaceId: string }) {
  const db = createClient();
  const userId = useWorkspaceStore((s) => s.currentUser?.id);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState('');
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await db.from('api_keys').select('*').eq('workspace_id', workspaceId).is('revoked_at', null).order('created_at', { ascending: false });
    setKeys((data as ApiKey[]) ?? []);
  }, [db, workspaceId]);
  useEffect(() => { void load(); }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { key, hash, prefix } = await generateApiKey();
    const { error } = await db.from('api_keys').insert({ workspace_id: workspaceId, name: name.trim(), key_hash: hash, key_prefix: prefix, created_by: userId });
    setBusy(false);
    if (error) { toast.error('The key could not be created.'); return; }
    setFresh(key);
    setName('');
    void load();
  };
  const revoke = async (key: ApiKey) => {
    const { error } = await db.from('api_keys').update({ revoked_at: new Date().toISOString() }).eq('id', key.id);
    if (error) toast.error('The key could not be revoked.');
    else { toast.success(`${key.name} no longer works`); void load(); }
  };

  return (
    <Section title="API keys" description={<>Let your own scripts read and add tasks. <Link href="/api-docs" target="_blank" className="font-semibold text-primary hover:underline">Read the docs</Link></>}>
      {fresh && (
        <div className="rounded-xl bg-muted p-4">
          <p className="text-sm font-semibold">Copy this key now. It is not shown again.</p>
          <code className="my-3 block select-all break-all font-mono text-sm">{fresh}</code>
          <div className="flex gap-2"><CopyButton text={fresh} label="Copy key" /><Button size="sm" variant="ghost" className="h-9" onClick={() => setFresh(null)}>I saved it</Button></div>
        </div>
      )}
      {keys.length > 0 && (
        <ul className="divide-y border-y">
          {keys.map((k) => (
            <li key={k.id} className="flex items-center gap-4 py-2.5">
              <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{k.name}</span><span className="block text-[13px] text-muted-foreground"><span className="font-mono">{k.key_prefix}...</span> {k.last_used_at ? `used ${formatRelativeTime(k.last_used_at)}` : 'never used'}</span></span>
              <Button size="sm" variant="ghost" className="h-9 text-destructive hover:text-destructive" onClick={() => revoke(k)}>Revoke</Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={create} className="flex gap-2">
        <Input aria-label="Key name" value={name} onChange={(e) => setName(e.target.value)} placeholder="What will use it?" maxLength={60} />
        <Button type="submit" variant="outline" loading={busy} disabled={!name.trim()}>Create key</Button>
      </form>
    </Section>
  );
}
