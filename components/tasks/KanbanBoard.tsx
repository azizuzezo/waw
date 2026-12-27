'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext, DragOverlay, PointerSensor, TouchSensor, useSensor, useSensors, useDroppable,
  closestCorners, defaultDropAnimationSideEffects,
  type DragStartEvent, type DragEndEvent, type DragOverEvent, type DropAnimation,
} from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronLeft, ChevronRight, Clock, Flag, Plus, Check } from 'lucide-react';
import { cn, getInitials } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { dueInfo, dueLabel, DUE_TONE, priorityMeta, taskRef } from '@/lib/tasks/meta';
import type { Task, TaskStatus, TaskStatusDef } from '@/types';
import { useT } from '@/lib/i18n/useT';
import { currentLocaleTag } from '@/lib/i18n/runtime';

interface KanbanBoardProps {
  tasks: Task[];
  columns: TaskStatusDef[];
  onTaskClick: (taskId: string) => void;
  /** Persist a move. Return a promise so the card can show it is saving. */
  onMove: (taskId: string, status: TaskStatus, position: number) => void | Promise<void>;
  /** Open the create form preset to a column. */
  onAdd?: (status: TaskStatus) => void;
  /** Column to bring into view on first render (e.g. from the dashboard's flow bar). */
  focusColumn?: string | null;
  /** Viewers can look but not drag, add or complete tasks. */
  canEdit?: boolean;
}

const dropAnimation: DropAnimation = {
  duration: 240,
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0' } } }),
};

function Avatarish({ name, url, title, tone }: { name?: string | null; url?: string | null; title: string; tone: 'primary' | 'muted' }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" title={title} className="size-6 rounded-full border-2 border-card object-cover" />;
  }
  return (
    <span
      title={title}
      className={cn(
        'flex size-6 items-center justify-center rounded-full border-2 border-card text-[11px] font-semibold',
        tone === 'primary' ? 'bg-primary/12 text-primary' : 'bg-muted text-muted-foreground',
      )}
    >
      {getInitials(name)}
    </span>
  );
}

/**
 * Card hierarchy: title first (it is what people scan for), then one meta
 * row. Colour only where it carries meaning: the project dot, the due chip
 * when time matters, the priority flag.
 */
function TaskCard({ task, done, saving, onClick, onComplete, overlay }: {
  task: Task; done?: boolean; saving?: boolean; onClick?: () => void; onComplete?: () => void; overlay?: boolean;
}) {
  const t = useT('tasks');
  const prio = priorityMeta(task.priority);
  const due = done ? null : dueInfo(task.due_date);

  return (
    <div
      role={overlay ? undefined : 'button'}
      tabIndex={overlay ? undefined : 0}
      aria-label={overlay ? undefined : task.title}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick?.(); }
      }}
      className={cn(
        'group relative cursor-pointer select-none rounded-2xl bg-card p-4 transition-shadow',
        'hover:shadow-[0_0_0_2px_var(--foreground)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        overlay && 'cursor-grabbing rotate-2 shadow-2xl',
      )}
    >
      <div className="flex items-center gap-2">
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
          {task.task_number ? (
            <span className="shrink-0 font-mono font-semibold tabular-nums text-muted-foreground/80">{taskRef(task.task_number)}</span>
          ) : null}
          <span className="size-2 shrink-0 rounded-full" style={{ background: task.project?.color || 'var(--primary)' }} />
          <span className="truncate">{task.project?.name || t('noProject')}</span>
        </span>
        {saving ? (
          <Spinner className="size-3.5 text-primary" label={t('savingMove')} />
        ) : prio ? (
          <span className={cn('inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold', prio.text)}>
            <Flag className="size-3 fill-current" />
            <span className={cn(prio.rank > 1 && 'sr-only')}>{t(prio.labelKey)}</span>
          </span>
        ) : null}
        {onComplete && !done && !saving && !overlay && (
          <button
            type="button"
            aria-label={t('markCompleteButton')}
            title={t('markCompleteButton')}
            // Keep the press away from dnd-kit (drag) and from the card (open sheet).
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onComplete(); }}
            className={cn(
              'flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-[opacity,color,border-color,background-color]',
              'hover:border-emerald-500 hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400',
              'focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              'opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100',
            )}
          >
            <Check className="size-3.5" strokeWidth={3} />
          </button>
        )}
      </div>

      <p className={cn('mt-2 line-clamp-3 text-[17px] font-semibold leading-[1.25] tracking-[-0.02em] text-foreground', done && 'text-muted-foreground line-through decoration-muted-foreground/50')}>
        {task.title}
      </p>

      {(due || done || task.assignee || task.creator) && (
        <div className="mt-3 flex items-center justify-between gap-2">
          {done ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-1.5 py-0.5 text-[13px] font-semibold text-emerald-700 dark:text-emerald-300">
              <Check className="size-3" strokeWidth={3} /> {t('doneLabel')}
            </span>
          ) : due ? (
            <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[13px] font-semibold', DUE_TONE[due.kind])}>
              <Clock className="size-3" /> {dueLabel(due, t, currentLocaleTag())}
            </span>
          ) : <span />}

          <span className="flex items-center -space-x-1.5">
            {task.creator && task.creator.id !== task.assignee_id && (
              <Avatarish name={task.creator.full_name || task.creator.email} url={null} tone="muted" title={`${t('createdByPrefix')} ${task.creator.full_name || task.creator.email}`} />
            )}
            {task.assignee && (
              <Avatarish name={task.assignee.full_name} url={task.assignee.avatar_url} tone="primary" title={task.assignee.full_name || ''} />
            )}
          </span>
        </div>
      )}
    </div>
  );
}

function SortableTaskCard({ task, done, saving, onClick, onComplete, canEdit }: { task: Task; done: boolean; saving: boolean; onClick: () => void; onComplete?: () => void; canEdit: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', task },
    disabled: !canEdit,
  });
  // dnd-kit makes the wrapper a focusable role="button"; the card inside is
  // already the keyboard target, so drop those to avoid a second, dead tab stop.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { role: _role, tabIndex: _tabIndex, ...dragAttributes } = attributes;
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(isDragging && 'rounded-2xl border-2 border-dashed border-foreground/40 [&>*]:invisible')}
      {...dragAttributes}
      {...(canEdit ? listeners : {})}
    >
      <TaskCard task={task} done={done} saving={saving} onClick={onClick} onComplete={onComplete} />
    </div>
  );
}

function Column({ col, tasks, saving, onTaskClick, onAdd, onComplete, canEdit }: {
  col: TaskStatusDef; tasks: Task[]; saving: Set<string>; onTaskClick: (id: string) => void; onAdd?: (status: string) => void; onComplete?: (id: string) => void; canEdit: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: col.key, data: { type: 'column', status: col.key } });
  const t = useT('tasks');

  return (
    <section
      id={`kanban-col-${col.key}`}
      aria-label={`${col.name}, ${tasks.length}`}
      className={cn('flex w-[min(20rem,84vw)] shrink-0 snap-start flex-col rounded-3xl lg:w-auto lg:min-w-[15rem] lg:flex-1', isOver && 'ring-2 ring-inset ring-foreground')}
      style={{ background: `color-mix(in oklab, ${col.color} 20%, var(--muted))` }}
    >
      <header className="flex items-center gap-2.5 pb-3 pl-5 pr-3 pt-4">
        <h2 className="min-w-0 truncate text-lg font-semibold tracking-[-0.03em] text-foreground">{col.name}</h2>
        <span className="flex-1 text-lg font-semibold tabular-nums text-foreground/60">{tasks.length}</span>
        {onAdd && (
          <button
            type="button"
            onClick={() => onAdd(col.key)}
            aria-label={t('addToColumn').replace('{column}', col.name)}
            title={t('addToColumn').replace('{column}', col.name)}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl text-foreground transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="size-5" />
          </button>
        )}
      </header>

      <SortableContext items={tasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className="kanban-col-scroll flex min-h-[160px] flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2 pt-0.5 lg:max-h-[calc(100dvh-20rem)]"
        >
          {tasks.map((task) => (
            <SortableTaskCard
              key={task.id}
              task={task}
              done={col.is_done}
              saving={saving.has(task.id)}
              onClick={() => onTaskClick(task.id)}
              onComplete={onComplete ? () => onComplete(task.id) : undefined}
              canEdit={canEdit}
            />
          ))}
          {tasks.length === 0 && (
            <button
              type="button"
              onClick={onAdd ? () => onAdd(col.key) : undefined}
              disabled={!onAdd}
              className={cn(
                'flex h-20 shrink-0 items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-3 text-center text-sm text-muted-foreground transition-colors',
                isOver ? 'border-transparent' : 'border-foreground/20 hover:border-foreground/50 hover:text-foreground',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default',
              )}
            >
              {onAdd && <Plus className="size-4" />}
              {t('columnDropHere')}
            </button>
          )}
        </div>
      </SortableContext>
    </section>
  );
}

export function KanbanBoard({ tasks, columns, onTaskClick, onMove, onAdd, focusColumn, canEdit = true }: KanbanBoardProps) {
  const t = useT('tasks');
  const [items, setItems] = useState<Task[]>(tasks);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScroll, setCanScroll] = useState({ left: false, right: false });

  useEffect(() => setItems(tasks), [tasks]);

  // Reflect horizontal overflow so the fade + arrows only appear when useful.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => setCanScroll({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { el.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [columns.length]);

  const scrollToColumn = (key: string) => {
    const el = document.getElementById(`kanban-col-${key}`);
    const box = scrollRef.current;
    if (!el || !box) return;
    box.scrollTo({ left: el.offsetLeft - box.offsetLeft - 8, behavior: 'smooth' });
    el.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.015)' }, { transform: 'scale(1)' }], { duration: 500, easing: 'ease-out', delay: 250 });
  };

  useEffect(() => {
    if (focusColumn) { const id = window.setTimeout(() => scrollToColumn(focusColumn), 350); return () => window.clearTimeout(id); }
  }, [focusColumn, columns.length]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    // Touch: a short press starts a drag so a normal swipe still scrolls the board.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
  );
  const fallbackKey = columns[0]?.key ?? 'backlog';

  const byStatus = useMemo(() => {
    const map: Record<string, Task[]> = {};
    columns.forEach((c) => { map[c.key] = []; });
    items
      .slice()
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .forEach((task) => {
        (map[task.status] ?? (map[fallbackKey] ??= [])).push(task);
      });
    return map;
  }, [items, columns, fallbackKey]);

  const findTask = (id: string) => items.find((x) => x.id === id) ?? null;
  const columnForId = (id: string): string | null => {
    if (columns.some((c) => c.key === id)) return id;
    return findTask(id)?.status ?? null;
  };

  function handleDragStart(e: DragStartEvent) {
    if (!canEdit) return;
    setActiveTask(findTask(String(e.active.id)));
  }

  function handleDragOver(e: DragOverEvent) {
    const { active, over } = e;
    if (!over) return;
    const activeId = String(active.id);
    const activeCol = columnForId(activeId);
    const overCol = columnForId(String(over.id));
    if (!activeCol || !overCol || activeCol === overCol) return;
    setItems((prev) => prev.map((x) => (x.id === activeId ? { ...x, status: overCol } : x)));
  }

  function handleDragEnd(e: DragEndEvent) {
    const origin = activeTask;
    setActiveTask(null);
    const { active, over } = e;
    if (!over) { setItems(tasks); return; }
    const activeId = String(active.id);
    const targetStatus = columnForId(String(over.id));
    if (!targetStatus) return;

    const colTasks = byStatus[targetStatus] || [];
    const oldIndex = colTasks.findIndex((x) => x.id === activeId);
    const overTaskIndex = colTasks.findIndex((x) => x.id === String(over.id));
    const newIndex = overTaskIndex === -1 ? colTasks.length - 1 : overTaskIndex;

    let ordered = colTasks;
    if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
      ordered = arrayMove(colTasks, oldIndex, newIndex);
      setItems((prev) => [...prev.filter((x) => x.status !== targetStatus), ...ordered]);
    } else if (origin && origin.status === targetStatus && oldIndex === newIndex) {
      return; // dropped where it started: nothing to save
    }

    const idx = ordered.findIndex((x) => x.id === activeId);
    const prevPos = idx > 0 ? ordered[idx - 1].position ?? 0 : null;
    const nextPos = idx < ordered.length - 1 ? ordered[idx + 1].position ?? 0 : null;
    let position: number;
    if (prevPos === null && nextPos === null) position = 1000;
    else if (prevPos === null) position = (nextPos as number) - 1;
    else if (nextPos === null) position = prevPos + 1;
    else position = (prevPos + nextPos) / 2;

    setItems((prev) => prev.map((x) => (x.id === activeId ? { ...x, position } : x)));
    setSaving((s) => new Set(s).add(activeId));
    Promise.resolve(onMove(activeId, targetStatus, position)).finally(() => {
      setSaving((s) => { const n = new Set(s); n.delete(activeId); return n; });
    });
  }

  // "Mark complete" shortcut on each card: the same move a drag into the
  // first done column would make, placed at the top of that column. Hidden
  // when the workspace has no column marked as done.
  const doneColumn = columns.find((c) => c.is_done);
  function handleComplete(taskId: string) {
    if (!doneColumn) return;
    const target = byStatus[doneColumn.key] || [];
    const position = target.length ? (target[0].position ?? 0) - 1 : 1000;
    setItems((prev) => prev.map((x) => (x.id === taskId ? { ...x, status: doneColumn.key, position } : x)));
    setSaving((s) => new Set(s).add(taskId));
    Promise.resolve(onMove(taskId, doneColumn.key, position)).finally(() => {
      setSaving((s) => { const n = new Set(s); n.delete(taskId); return n; });
    });
  }

  const scrollBy = (dir: number) => scrollRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  const activeDone = activeTask ? columns.find((c) => c.key === activeTask.status)?.is_done : false;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => { setActiveTask(null); setItems(tasks); }}
    >
      <div className="space-y-2">
        {(canScroll.left || canScroll.right) && (
          <div className="hidden justify-end gap-1 sm:flex">
            {([[-1, canScroll.left, t('scrollLeft'), ChevronLeft], [1, canScroll.right, t('scrollRight'), ChevronRight]] as const).map(([dir, can, label, Icon]) => (
              <button
                key={dir} type="button" onClick={() => scrollBy(dir)} disabled={!can} aria-label={label} title={label}
                className="flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-35"
              >
                <Icon className="size-4" aria-hidden />
              </button>
            ))}
          </div>
        )}

        <div
          ref={scrollRef}
          className={cn(
            'kanban-scroll -mx-1 flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-1 pb-3 pt-1 sm:snap-proximity',
            canScroll.left && canScroll.right ? 'board-fade-both' : canScroll.right ? 'board-fade-right' : canScroll.left ? 'board-fade-left' : '',
          )}
        >
          {columns.map((col) => (
            <Column
              key={col.key}
              col={col}
              tasks={byStatus[col.key] || []}
              saving={saving}
              onTaskClick={onTaskClick}
              onAdd={canEdit ? onAdd : undefined}
              onComplete={canEdit && doneColumn ? handleComplete : undefined}
              canEdit={canEdit}
            />
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={dropAnimation}>
        {activeTask ? <div className="w-[min(17rem,76vw)]"><TaskCard task={activeTask} done={!!activeDone} overlay /></div> : null}
      </DragOverlay>
    </DndContext>
  );
}

/** Board-shaped placeholder: columns and cards in the same rhythm as the real board. */
export function KanbanSkeleton() {
  return (
    <div className="flex gap-3 overflow-hidden" role="status" aria-label="Loading tasks">
      {[3, 2, 4, 1].map((cards, i) => (
        <div key={i} className="w-[min(20rem,84vw)] shrink-0 space-y-2 rounded-3xl bg-muted p-2 lg:w-auto lg:flex-1">
          <Skeleton className="mb-4 ml-3 mt-4 h-5 w-28 bg-border" />
          {Array.from({ length: cards }, (_, j) => <Skeleton key={j} className="h-28 rounded-2xl bg-border" />)}
        </div>
      ))}
    </div>
  );
}
