'use client';

import { daysUntil, whenText } from '@/lib/client/dates';
import { taskRef } from '@/lib/tasks/meta';
import { cn } from '@/lib/utils';
import type { Task, TaskStatusDef } from '@/types';
import { useLocaleTag } from '@/lib/i18n/locale-context';

/** Tasks as a plain list, grouped by column. */
export function TaskRows({ tasks, columns, onOpen, showProject }: { tasks: Task[]; columns: TaskStatusDef[]; onOpen: (id: string) => void; showProject?: boolean }) {
  useLocaleTag();
  return (
    <div className="space-y-3">
      {columns.map((column) => {
        const rows = tasks.filter((t) => t.status === column.key).sort((a, b) => (a.due_date ?? '9').localeCompare(b.due_date ?? '9'));
        return rows.length > 0 && (
          <section key={column.key} aria-label={column.name} className="rounded-3xl p-5 sm:rounded-4xl sm:p-7" style={{ background: `color-mix(in oklab, ${column.color} 20%, var(--muted))` }}>
            <h2 className="text-2xl font-semibold tracking-[-0.035em]">{column.name} <span className="font-semibold tabular-nums text-foreground/60">{rows.length}</span></h2>
            <ul className="mt-2 divide-y divide-foreground/10">
              {rows.map((t) => {
                const days = t.due_date && !column.is_done ? daysUntil(t.due_date) : null;
                return (
                  <li key={t.id}>
                    <button type="button" onClick={() => onOpen(t.id)} className="group flex min-h-14 w-full flex-wrap items-baseline gap-x-4 rounded-lg py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="w-9 shrink-0 text-[13px] tabular-nums text-muted-foreground">{taskRef(t.task_number)}</span>
                      <span className={cn('min-w-0 flex-1 break-words text-[17px] font-semibold leading-tight decoration-2 underline-offset-4 group-hover:underline', column.is_done && 'text-muted-foreground line-through')}>{t.title}</span>
                      <span className="flex shrink-0 items-baseline gap-4 text-sm text-muted-foreground">
                        {t.priority === 'urgent' && !column.is_done && <span className="font-semibold text-destructive">Urgent</span>}
                        {days !== null && <span className={cn(days < 0 && 'font-semibold text-destructive')}>{days === 0 ? <span className="marker font-semibold text-foreground">Today</span> : whenText(t.due_date!, false)}</span>}
                        {showProject && <span className="hidden max-w-32 truncate md:inline">{t.project?.name}</span>}
                        <span className="hidden w-24 truncate text-right sm:inline">{t.assignee?.full_name?.split(' ')[0] ?? ''}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
