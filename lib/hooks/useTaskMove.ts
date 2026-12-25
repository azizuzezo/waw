'use client';

import { toast } from 'sonner';
import { notifyCollaborationEmail } from '@/lib/client/notify-email';
import { createClient } from '@/lib/db/client';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import type { Task, TaskStatusDef } from '@/types';

/** Saves a drag on the board, and puts the card back if that fails. */
export function useTaskMove(tasks: Task[], setTasks: React.Dispatch<React.SetStateAction<Task[]>>, statuses: TaskStatusDef[]) {
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  return async (taskId: string, status: string, position: number) => {
    const before = tasks.find((t) => t.id === taskId);
    if (!before) return;
    const done = statuses.find((s) => s.key === status)?.is_done;
    const completed_at = done ? before.completed_at ?? new Date().toISOString() : null;
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status, position, completed_at } : t)));
    const { error } = await createClient().from('tasks').update({ status, position, completed_at }).eq('id', taskId);
    if (error) {
      setTasks((prev) => prev.map((t) => (t.id === taskId ? before : t)));
      toast.error('The task could not be moved.');
      return;
    }
    if (before.status !== status && currentWorkspace && before.creator?.id && before.creator.id !== currentUser?.id) {
      notifyCollaborationEmail({
        workspaceId: currentWorkspace.id, taskId, recipientIds: [before.creator.id], kind: 'status',
        taskTitle: before.title, detail: statuses.find((s) => s.key === status)?.name || status,
      });
    }
  };
}
