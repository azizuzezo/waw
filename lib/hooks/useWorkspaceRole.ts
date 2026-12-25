'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import type { WorkspaceRole } from '@/types';

/**
 * The signed-in person's role in the current workspace.
 *
 * owner / admin  — manage people and settings, approve delete requests, delete.
 * member         — add and change work data, cancel it, ask an admin to delete.
 * viewer         — read-only.
 */
export function useWorkspaceRole() {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const workspaceId = currentWorkspace?.id;
  const userId = currentUser?.id;
  const [role, setRole] = useState<WorkspaceRole | null>(null);

  const load = useCallback(async () => {
    if (!workspaceId || !userId) return;
    const { data } = await db
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)
      .maybeSingle();
    const next = (data?.role as WorkspaceRole | undefined) ?? (currentWorkspace?.owner_id === userId ? 'owner' : null);
    setRole(next);
  }, [db, workspaceId, userId, currentWorkspace?.owner_id]);

  useEffect(() => {
    if (!workspaceId || !userId) return;
    let active = true;
    db.from('workspace_members').select('role').eq('workspace_id', workspaceId).eq('user_id', userId).maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        setRole((data?.role as WorkspaceRole | undefined) ?? (currentWorkspace?.owner_id === userId ? 'owner' : null));
      });
    return () => { active = false; };
  }, [db, workspaceId, userId, currentWorkspace?.owner_id]);
  useRealtimeRefresh(
    [{ table: 'workspace_members', filter: `workspace_id=eq.${workspaceId}` }],
    load,
    !!workspaceId,
  );

  const isOwner = role === 'owner' || (!!userId && currentWorkspace?.owner_id === userId);
  const isAdmin = isOwner || role === 'admin';
  const canEdit = isAdmin || role === 'member';
  const isViewer = role === 'viewer';

  return { role, isOwner, isAdmin, canEdit, isViewer, loading: role === null };
}
