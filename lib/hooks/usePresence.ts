'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/db/client';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

export type PresenceStatus = 'online' | 'away' | 'in_meeting' | 'editing' | 'viewing';

export interface PresenceMember {
  userId: string;
  fullName: string | null;
  avatarUrl: string | null;
  status: PresenceStatus;
  page: string;
  lastSeen: string;
}

const PAGE_LABELS: Record<string, string> = {
  dashboard: 'On Dashboard',
  tasks: 'Working on Tasks',
  projects: 'Viewing Projects',
  calendar: 'Viewing Calendar',
  meetings: 'On Meetings Page',
  notes: 'Writing Notes',
  team: 'Viewing Team',
  settings: 'Settings',
};

export function getPageLabel(page: string): string {
  for (const [key, label] of Object.entries(PAGE_LABELS)) {
    if (page.includes(key)) return label;
  }
  return 'Online';
}

const HEARTBEAT_MS = 25_000;
const ONLINE_WINDOW_MS = 70_000;

/** Teammates with the workspace open right now. Each tab checks in every 25s. */
export function usePresence(currentPage: string) {
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const [members, setMembers] = useState<PresenceMember[]>([]);
  const workspaceId = currentWorkspace?.id;
  const userId = currentUser?.id;

  useEffect(() => {
    if (!workspaceId || !userId) return;
    const db = createClient();
    let stopped = false;

    const beat = async () => {
      const hidden = document.visibilityState === 'hidden';
      await db.from('presence').upsert(
        { workspace_id: workspaceId, user_id: userId, page: currentPage, status: hidden ? 'away' : 'online', last_seen: new Date().toISOString() },
        { onConflict: 'workspace_id,user_id' },
      );
      if (hidden || stopped) return;
      const { data } = await db
        .from('presence')
        .select('user_id, page, status, last_seen, profile:profiles(full_name, avatar_url)')
        .eq('workspace_id', workspaceId)
        .neq('user_id', userId)
        .gte('last_seen', new Date(Date.now() - ONLINE_WINDOW_MS).toISOString());
      if (stopped || !data) return;
      type Row = {
        user_id: string; page: string; status: PresenceStatus; last_seen: string;
        profile: { full_name: string | null; avatar_url: string | null } | null;
      };
      setMembers((data as unknown as Row[]).map((r) => ({
        userId: r.user_id,
        fullName: r.profile?.full_name ?? null,
        avatarUrl: r.profile?.avatar_url ?? null,
        status: r.status,
        page: r.page,
        lastSeen: r.last_seen,
      })));
    };

    beat();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') beat(); }, HEARTBEAT_MS);
    document.addEventListener('visibilitychange', beat);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', beat);
    };
  }, [workspaceId, userId, currentPage]);

  return members;
}
