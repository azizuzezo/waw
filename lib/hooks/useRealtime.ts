'use client';

import { useEffect, useRef } from 'react';
import { watchChanges } from '@/lib/db/live';

export interface RealtimeSubscription {
  table: string;
  /** Which rows: `<column>=eq.<uuid>`, e.g. `workspace_id=eq.<uuid>`. */
  filter: string;
}

/**
 * Calls `onChange` when a teammate (or another tab) changes any of the given
 * tables. Pages use it to silently refetch their own data.
 */
export function useRealtimeRefresh(
  subscriptions: RealtimeSubscription[],
  onChange: () => void,
  enabled = true,
) {
  const cb = useRef(onChange);
  useEffect(() => { cb.current = onChange; });
  const key = subscriptions.map((s) => `${s.table}:${s.filter.split('=eq.')[1]}`).join(',');

  useEffect(() => {
    if (!enabled) return;
    const keys = key.split(',').filter((k) => /:[0-9a-f-]{36}$/i.test(k));
    if (keys.length === 0) return;
    return watchChanges(keys, () => cb.current());
  }, [key, enabled]);
}
