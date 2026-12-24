'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import type { TaskCustomFieldDef } from '@/types';

/** Fetches a workspace's admin-defined custom task fields, ordered by position. */
export function useCustomFields(workspaceId: string | undefined) {
  const [fields, setFields] = useState<TaskCustomFieldDef[]>([]);
  const [loading, setLoading] = useState(true);
  const db = createClient();

  const fetchFields = useCallback(async () => {
    if (!workspaceId) { setFields([]); return; }
    const { data } = await db
      .from('task_custom_fields')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('position', { ascending: true });
    setFields((data as TaskCustomFieldDef[]) || []);
  }, [workspaceId]);

  const reload = useCallback(async () => {
    if (!workspaceId) { setFields([]); setLoading(false); return; }
    setLoading(true);
    await fetchFields();
    setLoading(false);
  }, [workspaceId, fetchFields]);

  useEffect(() => { reload(); }, [reload]);

  useRealtimeRefresh(
    [{ table: 'task_custom_fields', filter: `workspace_id=eq.${workspaceId}` }],
    () => { fetchFields(); },
    !!workspaceId,
  );

  return { fields, loading, reload };
}
