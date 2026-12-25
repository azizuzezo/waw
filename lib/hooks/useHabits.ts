'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api, errorText, timezone } from '@/lib/client/api';
import type { Habit } from '@/lib/habits';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

/** The signed-in person's habits in this workspace. Ticks show at once and are put back if saving fails. */
export function useHabits() {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const userId = useWorkspaceStore((s) => s.currentUser?.id);
  const [habits, setHabits] = useState<Habit[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    if (!workspaceId) return;
    api<{ habits: Habit[] }>(`/api/habits?${new URLSearchParams({ workspaceId, timezone: timezone() })}`)
      .then((r) => { setHabits(r.habits); setFailed(false); }, () => setFailed(true));
  }, [workspaceId]);
  useEffect(load, [load]);
  useRealtimeRefresh([{ table: 'habits', filter: `user_id=eq.${userId}` }, { table: 'habit_checks', filter: `user_id=eq.${userId}` }], load, !!userId);

  const check = async (habit: Habit, day: string, done: boolean) => {
    const put = (on: boolean) => setHabits((prev) => prev?.map((h) => (h.id !== habit.id ? h
      : { ...h, checks: on ? [...new Set([...h.checks, day])] : h.checks.filter((d) => d !== day) })) ?? null);
    put(done);
    try {
      await api('/api/habits/check', { workspaceId, id: habit.id, day, done });
    } catch (error) {
      put(!done);
      toast.error(errorText(error));
    }
  };
  const archive = async (habit: Habit, archived: boolean) => {
    try {
      await api('/api/habits', { workspaceId, id: habit.id, archived }, 'PATCH');
      toast.success(archived ? 'Habit stopped. Its history is kept.' : 'Habit is back.');
      load();
    } catch (error) {
      toast.error(errorText(error));
    }
  };

  return { habits, failed, load, check, archive };
}
