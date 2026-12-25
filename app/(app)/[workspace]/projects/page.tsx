'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowUpRight, ChevronRight, Plus } from 'lucide-react';
import { ProjectDialog } from '@/components/projects/ProjectDialog';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { daysUntil } from '@/lib/client/dates';
import { textOn } from '@/lib/colors';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useTaskStatuses } from '@/lib/hooks/useTaskStatuses';
import { useWorkspaceRole } from '@/lib/hooks/useWorkspaceRole';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';
import type { Project } from '@/types';

interface Count { project_id: string; status: string; due_date: string | null }

const GRID = 'grid gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3';
// Focus uses the outline from globals.css: the edge of the glass is a box-shadow and would replace a ring.
const CARD = 'group flex h-full w-full rounded-3xl p-5 text-left sm:rounded-4xl sm:p-7';
/** The project's colour, falling into the glass from the top left corner. */
const WASH = 'radial-gradient(115% 130% at 0 0, color-mix(in oklab, var(--hue) var(--wash), transparent), transparent 78%)';

export default function ProjectsPage() {
  const db = createClient();
  const { currentWorkspace } = useWorkspaceStore();
  const { canEdit } = useWorkspaceRole();
  const workspaceId = currentWorkspace?.id;
  const { doneKeys } = useTaskStatuses(workspaceId);
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [tasks, setTasks] = useState<Count[]>([]);
  const [failed, setFailed] = useState(false);
  const [creating, setCreating] = useState(useSearchParams().get('new') === '1');

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const [p, t] = await Promise.all([
      db.from('projects').select('*').eq('workspace_id', workspaceId).order('created_at'),
      db.from('tasks').select('project_id,status,due_date').eq('workspace_id', workspaceId).neq('status', 'cancelled').limit(2000),
    ]);
    setFailed(!!p.error);
    if (p.data) setProjects(p.data as Project[]);
    if (t.data) setTasks(t.data as unknown as Count[]);
  }, [db, workspaceId]);
  useEffect(() => { void load(); }, [load]);
  useRealtimeRefresh([{ table: 'projects', filter: `workspace_id=eq.${workspaceId}` }, { table: 'tasks', filter: `workspace_id=eq.${workspaceId}` }], load, !!workspaceId);

  const row = (p: Project, i: number) => {
    const mine = tasks.filter((t) => t.project_id === p.id);
    const done = mine.filter((t) => doneKeys.has(t.status)).length;
    const late = mine.filter((t) => !doneKeys.has(t.status) && t.due_date && daysUntil(t.due_date) < 0).length;
    const share = mine.length ? done / mine.length : 0;
    const deep = textOn(p.color) === '#FFFFFF';
    return (
      <li key={p.id} className="rise min-w-0" style={{ '--i': Math.min(i, 8) } as React.CSSProperties}>
        {/* Deep colours need a thinner wash by day, and a lift at night or navy disappears into the sky. */}
        <Link
          href={`/${currentWorkspace?.slug}/projects/${p.id}`}
          className={cn(CARD, 'tone-fog min-h-52 flex-col transition-transform duration-200 [--hue:var(--project)] hover:-translate-y-1 dark:[--hue:color-mix(in_oklab,var(--project)_var(--keep),white)] sm:min-h-64')}
          style={{ '--project': p.color, '--keep': deep ? '58%' : '100%', '--wash': deep ? '24%' : '44%', backgroundImage: p.status !== 'active' ? undefined : WASH } as React.CSSProperties}
        >
          <span className="flex items-start justify-between gap-4">
            <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl font-semibold ring-1 ring-inset ring-white/20" style={{ background: p.color, color: textOn(p.color) }}>
              {Array.from(p.name.trim())[0]?.toUpperCase() ?? 'P'}
            </span>
            <ArrowUpRight className="h-6 w-6 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
          </span>
          <span className="display mt-5 break-words text-[1.75rem] sm:text-[2rem]">{p.name}</span>
          {p.description && <span className="mt-2 line-clamp-2 break-words text-[15px] leading-snug text-muted-foreground">{p.description}</span>}
          <span className="mt-auto block pt-7">
            <span className="flex items-baseline justify-between gap-3 text-[15px] font-semibold">
              <span>
                {mine.length ? `${done} of ${mine.length} done` : 'No tasks yet'}
                {late > 0 && <span className="text-destructive">, {late} late</span>}
              </span>
              {mine.length > 0 && <span className="text-2xl leading-none tabular-nums tracking-[-0.045em]">{Math.round(share * 100)}%</span>}
            </span>
            <span className="mt-3 block h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>
              <span className="block h-full rounded-full bg-[var(--hue)] transition-[width] duration-700" style={{ width: `${share * 100}%` }} />
            </span>
          </span>
        </Link>
      </li>
    );
  };
  const active = projects?.filter((p) => p.status !== 'archived' && p.status !== 'cancelled') ?? [];
  const archived = projects?.filter((p) => p.status === 'archived') ?? [];
  const cancelled = projects?.filter((p) => p.status === 'cancelled') ?? [];

  return (
    <div>
      <PageHeader title="Projects" actions={canEdit ? <Button size="lg" onClick={() => setCreating(true)}><Plus aria-hidden /> New project</Button> : undefined} />
      {failed && !projects && <p role="alert" className="rounded-3xl bg-muted p-6">Projects could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>}
      {!projects && !failed && <div className={GRID}>{[0, 1, 2].map((i) => <Skeleton key={i} className="h-52 rounded-3xl sm:h-64 sm:rounded-4xl" />)}</div>}
      {projects && active.length === 0 && <EmptyState title="No projects yet" description={canEdit ? 'Group tasks that belong together, like a house move or a product launch.' : 'Nothing has been added yet.'} action={canEdit ? <Button onClick={() => setCreating(true)}>Create a project</Button> : undefined} />}
      {active.length > 0 && (
        <ul className={GRID}>
          {active.map(row)}
          {canEdit && (
            <li className="rise min-w-0" style={{ '--i': Math.min(active.length, 8) } as React.CSSProperties}>
              <button
                type="button"
                onClick={() => setCreating(true)}
                className={cn(CARD, 'items-center gap-4 border-2 border-dashed border-input transition-colors hover:border-foreground/50 hover:bg-secondary md:min-h-64 md:flex-col md:items-start md:justify-between')}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-secondary transition-colors group-hover:bg-foreground group-hover:text-background">
                  <Plus className="h-6 w-6" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="display block text-2xl md:text-[2rem]">New project</span>
                  <span className="mt-1 block text-[15px] leading-snug text-muted-foreground md:mt-2">Group tasks that belong together.</span>
                </span>
              </button>
            </li>
          )}
        </ul>
      )}
      {archived.length > 0 && (
        <details className="group/archive mt-6 sm:mt-8">
          <summary className="-ml-2 flex h-11 w-fit list-none items-center gap-1.5 rounded-xl px-2 text-lg font-semibold tracking-[-0.02em] transition-colors hover:bg-accent [&::-webkit-details-marker]:hidden">
            <ChevronRight className="h-5 w-5 transition-transform group-open/archive:rotate-90" aria-hidden />
            Archived, {archived.length}
          </summary>
          <ul className={cn(GRID, 'mt-3')}>{archived.map(row)}</ul>
        </details>
      )}
      {cancelled.length > 0 && (
        <details className="group/cancelled mt-6 sm:mt-8">
          <summary className="-ml-2 flex h-11 w-fit list-none items-center gap-1.5 rounded-xl px-2 text-lg font-semibold tracking-[-0.02em] transition-colors hover:bg-accent [&::-webkit-details-marker]:hidden">
            <ChevronRight className="h-5 w-5 transition-transform group-open/cancelled:rotate-90" aria-hidden />
            Cancelled, {cancelled.length}
          </summary>
          <ul className={cn(GRID, 'mt-3')}>{cancelled.map(row)}</ul>
        </details>
      )}
      {canEdit && <ProjectDialog open={creating} onClose={() => setCreating(false)} onSaved={(p) => setProjects((prev) => [...(prev ?? []), p])} />}
    </div>
  );
}
