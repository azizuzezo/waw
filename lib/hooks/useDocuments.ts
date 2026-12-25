'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, timezone } from '@/lib/client/api';
import { createClient } from '@/lib/db/client';
import { DOCUMENT_COLUMNS, type DocumentRow } from '@/lib/documents/types';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

/** The workspace's documents. Keeps asking about ones still being read. */
export function useDocuments() {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const workspaceId = currentWorkspace?.id;
  const [documents, setDocuments] = useState<DocumentRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    if (!workspaceId) return;
    const { data, error } = await db.from('documents').select(DOCUMENT_COLUMNS)
      .eq('workspace_id', workspaceId).order('created_at', { ascending: false }).limit(500);
    setFailed(!!error);
    if (data) setDocuments(data as unknown as DocumentRow[]);
  }, [db, workspaceId]);
  useEffect(() => { void reload(); }, [reload]);
  useRealtimeRefresh([{ table: 'documents', filter: `workspace_id=eq.${workspaceId}` }], reload, !!workspaceId);

  const reading = (documents ?? []).filter((d) => d.status === 'reading' && d.created_by === currentUser?.id).map((d) => d.id).join();
  useEffect(() => {
    if (!reading) return;
    let stopped = false;
    const poll = async (id: string) => {
      while (!stopped) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        if (stopped) return;
        const { status } = await api<{ status: string }>(`/api/documents/${id}/read`, { timezone: timezone() }).catch(() => ({ status: 'reading' }));
        if (status !== 'reading') { void reload(); return; }
      }
    };
    reading.split(',').forEach(poll);
    return () => { stopped = true; };
  }, [reading, reload]);

  return { documents, setDocuments, failed, reload };
}
