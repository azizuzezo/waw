'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowUpRight, Plus } from 'lucide-react';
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
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import type { Project } from '@/types';

interface Count { project_id: string; status: string; due_date: string | null }

export default function ProjectsPage() {
  const db = createClient();
  const { currentWorkspace } = useWorkspaceStore();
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
    return (
      <li key={p.id} className="rise" style={{ '--i': i } as React.CSSProperties}>
        <Link
          href={`/${currentWorkspace?.slug}/projects/${p.id}`}
          className="tone-fog group relative flex h-full min-h-56 flex-col overflow-hidden rounded-3xl p-5 transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:rounded-4xl sm:p-6"
        >
          <span aria-hidden className="absolute inset-x-0 top-0 h-1.5" style={{ background: p.color }} />
          <span className="flex items-start justify-between gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg font-semibold" style={{ background: p.color, color: textOn(p.color) }}>
              {p.name.trim().charAt(0).toUpperCase() || 'P'}
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-muted-foreground transition-colors group-hover:bg-foreground group-hover:text-background">
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            </span>
          </span>
          <span className="display mt-4 break-words text-[1.75rem] leading-[1.1] sm:text-[2rem]">{p.name}</span>
          {p.description && <span className="mt-2 line-clamp-2 text-[15px] leading-snug text-muted-foreground">{p.description}</span>}
          <span className="mt-auto pt-6">
            <span className="flex items-center justify-between gap-3 text-sm font-semibold">
              <span>{mine.length ? `${done} of ${mine.length} done` : 'No tasks yet'}</span>
              {mine.length > 0 && <span className="tabular-nums">{Math.round(share * 100)}%</span>}
            </span>
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>
              <span className="block h-full rounded-full transition-[width] duration-700" style={{ width: `${share * 100}%`, background: p.color }} />
            </span>
            {late > 0 && <span className="mt-2 block text-[13px] font-semibold text-destructive">{late} {late === 1 ? 'task' : 'tasks'} late</span>}
          </span>
        </Link>
      </li>
    );
  };
  const active = projects?.filter((p) => p.status !== 'archived') ?? [];
  const archived = projects?.filter((p) => p.status === 'archived') ?? [];

  return (
    <div>
      <PageHeader title="Projects" actions={<Button size="lg" onClick={() => setCreating(true)}><Plus aria-hidden /> New project</Button>} />
      {failed && !projects && <p role="alert" className="rounded-3xl bg-muted p-6">Projects could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>}
      {!projects && !failed && <div className="grid gap-3 pb-3 sm:grid-cols-[repeat(auto-fit,minmax(21rem,1fr))] sm:gap-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-56 rounded-4xl" />)}</div>}
      {projects && active.length === 0 && <EmptyState title="No projects yet" description="Group tasks that belong together, like a house move or a product launch." action={<Button onClick={() => setCreating(true)}>Create a project</Button>} />}
      {active.length > 0 && (
        <ul className="grid gap-3 pb-3 sm:grid-cols-[repeat(auto-fit,minmax(21rem,1fr))] sm:gap-4">
          {active.map(row)}
          <li className="rise" style={{ '--i': active.length } as React.CSSProperties}>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="group flex h-full min-h-56 w-full flex-col items-start justify-between rounded-3xl border-2 border-dashed border-input/70 p-5 text-left transition-colors hover:border-foreground/40 hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:rounded-4xl sm:p-6"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary text-foreground transition-colors group-hover:bg-foreground group-hover:text-background">
                <Plus className="h-5 w-5" aria-hidden />
              </span>
              <span>
                <span className="display block text-[1.75rem] leading-[1.1] sm:text-[2rem]">New project</span>
                <span className="mt-2 block text-[15px] leading-snug text-muted-foreground">Group tasks that belong together.</span>
              </span>
            </button>
          </li>
        </ul>
      )}
      {archived.length > 0 && <details className="mt-8"><summary className="w-fit rounded-lg text-lg font-semibold">Archived ({archived.length})</summary><ul className="mt-4 grid gap-3 pb-3 sm:grid-cols-[repeat(auto-fit,minmax(21rem,1fr))] sm:gap-4">{archived.map(row)}</ul></details>}
      <ProjectDialog open={creating} onClose={() => setCreating(false)} onSaved={(p) => setProjects((prev) => [...(prev ?? []), p])} />
    </div>
  );
}
