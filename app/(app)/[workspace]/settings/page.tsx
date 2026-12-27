'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ApiSettings } from '@/components/settings/ApiSettings';
import { BoardSettings } from '@/components/settings/BoardSettings';
import { NotificationSettings } from '@/components/settings/NotificationSettings';
import { ProfileSettings } from '@/components/settings/ProfileSettings';
import { WorkspaceSettings } from '@/components/settings/WorkspaceSettings';
import { LanguageSettings } from '@/components/common/LanguageMenu';
import { Section } from '@/components/settings/Section';
import { PageHeader } from '@/components/ui/page-header';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';
import type { WorkspaceMember } from '@/types';

const TABS = [['profile', 'Profile'], ['language', 'Language'], ['notifications', 'Notifications'], ['workspace', 'Workspace'], ['board', 'Task board'], ['api', 'API']] as const;
type Tab = (typeof TABS)[number][0];

export default function SettingsPage() {
  const db = createClient();
  const router = useRouter();
  const pathname = usePathname();
  const asked = useSearchParams().get('tab') as Tab | null;
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const workspaceId = currentWorkspace?.id;
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const isOwner = !!currentUser && currentWorkspace?.owner_id === currentUser.id;
  const role = members.find((m) => m.user_id === currentUser?.id)?.role;
  const isAdmin = isOwner || role === 'admin' || role === 'owner';
  const tabs = TABS.filter(([id]) => isAdmin || (id !== 'board' && id !== 'api'));
  const tab = tabs.some(([id]) => id === asked) ? asked! : 'profile';

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const { data } = await db.from('workspace_members').select('*, profile:profiles(*)').eq('workspace_id', workspaceId);
    setMembers((data as WorkspaceMember[]) ?? []);
  }, [db, workspaceId]);
  useEffect(() => { void load(); }, [load]);
  useRealtimeRefresh([{ table: 'workspace_members', filter: `workspace_id=eq.${workspaceId}` }], load, !!workspaceId);

  if (!currentWorkspace) return null;
  return (
    <div>
      <PageHeader title="Settings" />
      <nav aria-label="Settings" className="-mx-3 mb-4 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
        <ul className="flex gap-1.5">
          {tabs.map(([id, label]) => (
            <li key={id}>
              <button
                type="button" onClick={() => router.replace(`${pathname}?tab=${id}`, { scroll: false })} aria-current={tab === id ? 'page' : undefined}
                className={cn('h-11 whitespace-nowrap rounded-2xl px-4 text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring', tab === id ? 'bg-foreground text-background' : 'bg-secondary hover:bg-accent')}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {tab === 'profile' && <ProfileSettings key={currentUser?.id} />}
      {tab === 'language' && (
        <Section title="Language" description="The language of the buttons, menus and labels. Waw still answers in whatever language you write or speak in.">
          <LanguageSettings />
        </Section>
      )}
      {tab === 'notifications' && <NotificationSettings />}
      {tab === 'workspace' && <WorkspaceSettings key={workspaceId} members={members} isAdmin={isAdmin} isOwner={isOwner} />}
      {tab === 'board' && <BoardSettings workspaceId={currentWorkspace.id} />}
      {tab === 'api' && <ApiSettings workspaceId={currentWorkspace.id} />}
    </div>
  );
}
