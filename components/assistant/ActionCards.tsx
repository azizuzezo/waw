'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlarmClock, CalendarDays, Check, CheckSquare, NotebookPen, Pencil, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { AssistantAction } from '@/lib/assistant/types';
import { whenInText } from '@/lib/client/dates';
import { createClient } from '@/lib/db/client';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

const KINDS: Record<AssistantAction['kind'], { icon: LucideIcon; label: string; table?: string }> = {
  task: { icon: CheckSquare, label: 'Task added', table: 'tasks' },
  reminder: { icon: AlarmClock, label: 'Reminder set', table: 'reminders' },
  event: { icon: CalendarDays, label: 'On the calendar', table: 'events' },
  note: { icon: NotebookPen, label: 'Note saved', table: 'notes' },
  done: { icon: Check, label: 'Done' },
  updated: { icon: Pencil, label: 'Changed' },
};

/** What the assistant did. New things can be taken back with one click. */
export function ActionCards({ actions, canUndo }: { actions: AssistantAction[]; canUndo?: boolean }) {
  const slug = useWorkspaceStore((s) => s.currentWorkspace?.slug);
  const [undone, setUndone] = useState<string[]>([]);
  const shown = actions.filter((a) => !undone.includes(a.id));
  if (!shown.length) return null;

  const undo = async (action: AssistantAction) => {
    const { error } = await createClient().from(KINDS[action.kind].table!).delete().eq('id', action.id);
    if (error) toast.error('That could not be undone.');
    else setUndone((prev) => [...prev, action.id]);
  };

  return (
    <ul className="mt-3 max-w-xl divide-y overflow-hidden rounded-xl border bg-card">
      {shown.map((action, i) => {
        const kind = KINDS[action.kind];
        return (
          <li key={`${action.id}-${i}`} className="flex items-center gap-3 px-3.5 py-2.5">
            <kind.icon className="h-[18px] w-[18px] shrink-0 text-primary" aria-hidden />
            <Link href={`/${slug}${action.path}`} className="min-w-0 flex-1 rounded hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="block truncate text-sm font-semibold text-foreground">{action.title}</span>
              <span className="block text-[13px] text-muted-foreground">
                {kind.label}{action.detail && `, ${action.kind === 'task' ? `due ${whenInText(action.detail, false)}` : whenInText(action.detail)}`}
              </span>
            </Link>
            {canUndo && kind.table && (
              <button type="button" onClick={() => undo(action)} className="h-9 rounded-lg px-2.5 text-[13px] font-semibold text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Undo
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
