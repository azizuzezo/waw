'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ApiSettings } from '@/components/settings/ApiSettings';
import { BoardSettings } from '@/components/settings/BoardSettings';
import { NotificationSettings } from '@/components/settings/NotificationSettings';
import { ProfileSettings } from '@/components/settings/ProfileSettings';
import { WorkspaceSettings } from '@/components/settings/WorkspaceSettings';
import { PageHeader } from '@/components/ui/page-header';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';
import type { WorkspaceMember } from '@/types';

const TABS = [['profile', 'Profile'], ['notifications', 'Notifications'], ['workspace', 'Workspace'], ['board', 'Task board'], ['api', 'API']] as const;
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
      <nav aria-label="Settings" className="-mx-4 mb-8 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
        <ul className="flex gap-6">
          {tabs.map(([id, label]) => (
            <li key={id}>
              <button
                type="button" onClick={() => router.replace(`${pathname}?tab=${id}`, { scroll: false })} aria-current={tab === id ? 'page' : undefined}
                className={cn('-mb-px h-11 whitespace-nowrap border-b-2 text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring', tab === id ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {tab === 'profile' && <ProfileSettings key={currentUser?.id} />}
      {tab === 'notifications' && <NotificationSettings />}
      {tab === 'workspace' && <WorkspaceSettings key={workspaceId} members={members} isAdmin={isAdmin} isOwner={isOwner} />}
      {tab === 'board' && <BoardSettings workspaceId={currentWorkspace.id} />}
      {tab === 'api' && <ApiSettings workspaceId={currentWorkspace.id} />}
    </div>
  );
}
