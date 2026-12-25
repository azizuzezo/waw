'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { Block } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { api, errorText } from '@/lib/client/api';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { formatRelativeTime } from '@/lib/utils';
import type { DeletionRequest } from '@/types';

const KIND: Record<string, string> = {
  task: 'Task', project: 'Project', note: 'Note', document: 'Document', event: 'Event',
};

/** Admin-only queue: members ask to delete work data, an admin approves or rejects. */
export function DeleteRequestsPanel({ workspaceId }: { workspaceId: string }) {
  const [requests, setRequests] = useState<DeletionRequest[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { requests: rows } = await api<{ requests: DeletionRequest[] }>(`/api/deletion-requests?workspaceId=${workspaceId}`);
      setRequests(rows);
    } catch {
      setRequests([]);
    }
  }, [workspaceId]);
  useEffect(() => {
    let active = true;
    api<{ requests: DeletionRequest[] }>(`/api/deletion-requests?workspaceId=${workspaceId}`)
      .then(({ requests: rows }) => { if (active) setRequests(rows); })
      .catch(() => { if (active) setRequests([]); });
    return () => { active = false; };
  }, [workspaceId]);
  useRealtimeRefresh([{ table: 'deletion_requests', filter: `workspace_id=eq.${workspaceId}` }], load, !!workspaceId);

  const act = async (id: string, action: 'approve' | 'reject') => {
    setBusy(id);
    try {
      await api(`/api/deletion-requests/${id}`, { action });
      toast.success(action === 'approve' ? 'Deleted.' : 'Request rejected.');
      await load();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  const pending = (requests ?? []).filter((r) => r.status === 'pending');
  const history = (requests ?? []).filter((r) => r.status !== 'pending').slice(0, 8);

  return (
    <Block tone="fog" className="mt-3 sm:mt-4">
      <h2 className="text-2xl font-semibold tracking-[-0.035em]">Delete requests</h2>
      <p className="mt-1 text-sm text-muted-foreground">Members can cancel work data themselves. Deleting it for good waits for your approval here.</p>
      {requests === null && <p className="mt-3 text-sm text-muted-foreground">Loading…</p>}
      {requests !== null && pending.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Nothing waiting for approval.</p>}
      {pending.length > 0 && (
        <ul className="mt-3 divide-y divide-border">
          {pending.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{KIND[r.resource_type] ?? r.resource_type}: {r.resource_title}</span>
                <span className="block text-sm text-muted-foreground">
                  Asked by {r.requester?.full_name || r.requester?.email || 'a teammate'}, {formatRelativeTime(r.created_at)}
                  {r.reason && ` — ${r.reason}`}
                </span>
              </span>
              <Button size="sm" variant="outline" className="h-9" disabled={busy === r.id} onClick={() => act(r.id, 'reject')}><X aria-hidden /> Reject</Button>
              <Button size="sm" variant="destructive" className="h-9" loading={busy === r.id} onClick={() => act(r.id, 'approve')}><Check aria-hidden /> Approve and delete</Button>
            </li>
          ))}
        </ul>
      )}
      {history.length > 0 && (
        <details className="mt-3">
          <summary className="w-fit cursor-pointer text-sm font-semibold text-muted-foreground hover:text-foreground">Past requests, {history.length}</summary>
          <ul className="mt-2 divide-y divide-border">
            {history.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{KIND[r.resource_type] ?? r.resource_type}: {r.resource_title}</span>
                <span className="capitalize text-muted-foreground">{r.status}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Block>
  );
}
