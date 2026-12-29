'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlarmClock, Ban, CalendarDays, Check, CheckSquare, NotebookPen, Pencil, Sprout, Target, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { AssistantAction } from '@/lib/assistant/types';
import { whenInText } from '@/lib/client/dates';
import { createClient } from '@/lib/db/client';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { useLocaleTag } from '@/lib/i18n/locale-context';

const KINDS: Record<AssistantAction['kind'], { icon: LucideIcon; label: string; table?: string }> = {
  task: { icon: CheckSquare, label: 'Task added', table: 'tasks' },
  reminder: { icon: AlarmClock, label: 'Reminder set', table: 'reminders' },
  event: { icon: CalendarDays, label: 'On the calendar', table: 'events' },
  note: { icon: NotebookPen, label: 'Note saved', table: 'notes' },
  done: { icon: Check, label: 'Done' },
  updated: { icon: Pencil, label: 'Changed' },
  cancelled: { icon: Ban, label: 'Task cancelled' },
  habit: { icon: Sprout, label: 'Habit started', table: 'habits' },
  habit_done: { icon: Check, label: 'Ticked' },
  resolution: { icon: Target, label: 'Resolution started', table: 'resolutions' },
};

/** What the assistant did. New things can be taken back with one click. */
export function ActionCards({ actions, canUndo }: { actions: AssistantAction[]; canUndo?: boolean }) {
  useLocaleTag();
  const slug = useWorkspaceStore((s) => s.currentWorkspace?.slug);
  const [undone, setUndone] = useState<string[]>([]);
  const shown = actions.filter((a) => !undone.includes(a.id));
  if (!shown.length) return null;

  const undo = async (action: AssistantAction) => {
    const db = createClient();
    // Work data is cancelled, not deleted. Reminders and habits are personal and can go.
    const { error } = action.kind === 'task'
      ? await db.from('tasks').update({ status: 'cancelled', completed_at: null }).eq('id', action.id)
      : action.kind === 'event' || action.kind === 'note'
        ? await db.from(KINDS[action.kind].table!).update({ cancelled_at: new Date().toISOString() }).eq('id', action.id)
        : action.kind === 'resolution'
          ? await db.from('resolutions').update({ archived_at: new Date().toISOString() }).eq('id', action.id)
        : await db.from(KINDS[action.kind].table!).delete().eq('id', action.id);
    if (error) toast.error('That could not be undone.');
    else setUndone((prev) => [...prev, action.id]);
  };

  return (
    <ul className="mt-2 max-w-xl space-y-2">
      {shown.map((action, i) => {
        const kind = KINDS[action.kind];
        return (
          <li key={`${action.id}-${i}`} className="flex items-center gap-3.5 rounded-[1.125rem] bg-card px-3 py-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFE3A8] text-[#7A4B00]"><kind.icon className="h-[18px] w-[18px]" aria-hidden /></span>
            <Link href={`/${slug}${action.path}`} className="min-w-0 flex-1 rounded hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="block truncate text-[15px] font-semibold">{action.title}</span>
              <span className="block text-[13px] font-medium text-muted-foreground">
                {kind.label}{action.detail && `, ${action.kind === 'task' ? `due ${whenInText(action.detail, false)}` : whenInText(action.detail)}`}
              </span>
            </Link>
            {canUndo && kind.table && (
              <button type="button" onClick={() => undo(action)} className="h-10 rounded-xl px-3 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Undo
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
