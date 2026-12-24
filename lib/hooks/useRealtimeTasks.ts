'use client';

import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import type { Task } from '@/types';

// Same projection as the tasks page's first fetch, so cards render identically.
const TASK_SELECT = '*, assignee:assignee_id(full_name, avatar_url), creator:created_by(id, full_name, avatar_url, email), project:projects(name, color)';

/** Keeps a Task[] state in sync with one workspace's tasks. */
export function useRealtimeTasks(
  workspaceId: string | undefined,
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>,
) {
  useRealtimeRefresh(
    [{ table: 'tasks', filter: `workspace_id=eq.${workspaceId}` }],
    async () => {
      const { data } = await createClient().from('tasks').select(TASK_SELECT).eq('workspace_id', workspaceId!);
      if (!data) return;
      const fresh = new Map((data as unknown as Task[]).map((t) => [t.id, t]));
      setTasks((prev) => {
        // Keep the current order, drop deleted tasks, put new ones first.
        const kept = prev.filter((t) => fresh.has(t.id)).map((t) => fresh.get(t.id)!);
        const known = new Set(prev.map((t) => t.id));
        return [...[...fresh.values()].filter((t) => !known.has(t.id)), ...kept];
      });
    },
    !!workspaceId,
  );
}
