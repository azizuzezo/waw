'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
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

  const row = (p: Project) => {
    const mine = tasks.filter((t) => t.project_id === p.id);
    const done = mine.filter((t) => doneKeys.has(t.status)).length;
    const late = mine.filter((t) => !doneKeys.has(t.status) && t.due_date && daysUntil(t.due_date) < 0).length;
    const share = mine.length ? done / mine.length : 0;
    return (
      <li key={p.id} className="rise">
        <Link
          href={`/${currentWorkspace?.slug}/projects/${p.id}`} style={{ background: p.color, color: textOn(p.color) }}
          className="relative flex min-h-72 flex-col overflow-hidden rounded-3xl p-5 transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:rounded-4xl sm:p-7"
        >
          {/* The colour fills up as tasks get done. */}
          <span aria-hidden className="absolute inset-y-0 left-0 bg-black/15 transition-[width] duration-700" style={{ width: `${share * 100}%` }} />
          <span className="display relative break-words text-[2.25rem] sm:text-[2.75rem]">{p.name}</span>
          {p.description && <span className="relative mt-3 line-clamp-2 text-[17px] leading-snug">{p.description}</span>}
          <span className="relative mt-auto flex items-end justify-between gap-4 pt-8">
            <span className="text-lg font-semibold">{mine.length ? `${done} of ${mine.length} done` : 'No tasks yet'}{late > 0 && <span className="block">{late} late</span>}</span>
            {mine.length > 0 && <span className="display text-6xl tabular-nums">{Math.round(share * 100)}<span className="text-3xl">%</span></span>}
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
      {!projects && !failed && <div className="grid gap-3 pb-3 sm:grid-cols-[repeat(auto-fit,minmax(21rem,1fr))] sm:gap-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72 rounded-4xl" />)}</div>}
      {projects && active.length === 0 && <EmptyState title="No projects yet" description="Group tasks that belong together, like a house move or a product launch." action={<Button onClick={() => setCreating(true)}>Create a project</Button>} />}
      {active.length > 0 && <ul className="grid gap-3 pb-3 sm:grid-cols-[repeat(auto-fit,minmax(21rem,1fr))] sm:gap-4">{active.map(row)}</ul>}
      {archived.length > 0 && <details className="mt-8"><summary className="w-fit rounded-lg text-lg font-semibold">Archived ({archived.length})</summary><ul className="mt-4 grid gap-3 pb-3 sm:grid-cols-[repeat(auto-fit,minmax(21rem,1fr))] sm:gap-4">{archived.map(row)}</ul></details>}
      <ProjectDialog open={creating} onClose={() => setCreating(false)} onSaved={(p) => setProjects((prev) => [...(prev ?? []), p])} />
    </div>
  );
}
