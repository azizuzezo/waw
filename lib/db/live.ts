'use client';

import { createClient } from './client';

/**
 * Live updates. Triggers bump a counter per (table, scope) on every write
 * (see change_counters in db/schema.sql); visible tabs ask for the counters
 * they care about every few seconds and refetch only what moved.
 */
const INTERVAL_MS = 4000;

interface Watch {
  keys: string[]; // "<table>:<scope uuid>"
  onChange: () => void;
}

const watches = new Set<Watch>();
let seen = new Map<string, number>();
let timer: ReturnType<typeof setInterval> | null = null;
let busy = false;

async function check() {
  if (busy || document.visibilityState !== 'visible' || watches.size === 0) return;
  busy = true;
  try {
    const wanted = new Set([...watches].flatMap((w) => w.keys));
    const scopes = [...new Set([...wanted].map((k) => k.split(':')[1]))];
    const { data, error } = await createClient().rpc('get_changes', { scopes });
    if (error || !data) return;

    const now = new Map<string, number>([...wanted].map((k) => [k, 0]));
    for (const row of data as { table_name: string; scope: string; version: number }[]) {
      const key = `${row.table_name}:${row.scope}`;
      if (now.has(key)) now.set(key, Number(row.version));
    }
    // A key seen for the first time only sets the baseline.
    const moved = new Set([...now].filter(([k, v]) => seen.has(k) && seen.get(k) !== v).map(([k]) => k));
    seen = now;
    watches.forEach((w) => { if (w.keys.some((k) => moved.has(k))) w.onChange(); });
  } finally {
    busy = false;
  }
}

export function watchChanges(keys: string[], onChange: () => void) {
  const watch = { keys, onChange };
  watches.add(watch);
  if (!timer) {
    timer = setInterval(check, INTERVAL_MS);
    document.addEventListener('visibilitychange', check);
  }
  void check();
  return () => {
    watches.delete(watch);
    if (watches.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
      document.removeEventListener('visibilitychange', check);
    }
  };
}
