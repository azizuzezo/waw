'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import type { TaskStatusDef } from '@/types';

/**
 * Fetches a workspace's Kanban columns (task_statuses), ordered by
 * position. Shared by KanbanBoard, the Tasks page, TaskDetailSheet,
 * Settings' column manager, and Dashboard's completion stats — all of
 * them need the same "what are this workspace's columns, and which one(s)
 * count as done" answer.
 *
 * Live-synced: an admin adding/renaming/reordering a column updates every
 * open board without a refresh.
 */
export function useTaskStatuses(workspaceId: string | undefined) {
  const [statuses, setStatuses] = useState<TaskStatusDef[]>([]);
  const [loading, setLoading] = useState(true);
  const db = createClient();

  const fetchStatuses = useCallback(async () => {
    if (!workspaceId) { setStatuses([]); return; }
    const { data } = await db
      .from('task_statuses')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('position', { ascending: true });
    setStatuses((data as TaskStatusDef[]) || []);
  }, [workspaceId]);

  const reload = useCallback(async () => {
    if (!workspaceId) { setStatuses([]); setLoading(false); return; }
    setLoading(true);
    await fetchStatuses();
    setLoading(false);
  }, [workspaceId, fetchStatuses]);

  useEffect(() => { reload(); }, [reload]);

  useRealtimeRefresh(
    [{ table: 'task_statuses', filter: `workspace_id=eq.${workspaceId}` }],
    () => { fetchStatuses(); },
    !!workspaceId,
  );

  const doneKeys = new Set(statuses.filter((s) => s.is_done).map((s) => s.key));
  const defaultKey = statuses[0]?.key ?? 'todo';

  return { statuses, loading, reload, doneKeys, defaultKey };
}
