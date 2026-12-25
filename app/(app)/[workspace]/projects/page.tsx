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
    return (
      <li key={p.id}>
        <Link href={`/${currentWorkspace?.slug}/projects/${p.id}`} className="group grid items-center gap-x-8 gap-y-2 rounded py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[1fr_15rem]">
          <span className="flex min-w-0 items-start gap-3">
            <span className="mt-1.5 h-3.5 w-3.5 shrink-0 rounded-[4px]" style={{ background: p.color }} aria-hidden />
            <span className="min-w-0"><span className="block truncate text-base font-semibold group-hover:text-primary">{p.name}</span>{p.description && <span className="block truncate text-sm text-muted-foreground">{p.description}</span>}</span>
          </span>
          <span className="pl-[1.625rem] sm:pl-0">
            <span className="flex justify-between text-[13px] text-muted-foreground"><span>{mine.length ? `${done} of ${mine.length} done` : 'No tasks yet'}</span>{late > 0 && <span className="font-semibold text-destructive">{late} late</span>}</span>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: mine.length ? `${(done / mine.length) * 100}%` : 0 }} /></span>
          </span>
        </Link>
      </li>
    );
  };
  const active = projects?.filter((p) => p.status !== 'archived') ?? [];
  const archived = projects?.filter((p) => p.status === 'archived') ?? [];

  return (
    <div>
      <PageHeader title="Projects" actions={<Button onClick={() => setCreating(true)}><Plus aria-hidden /> New project</Button>} />
      {failed && !projects && <p role="alert" className="rounded-xl bg-muted p-5 text-sm">Projects could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>}
      {!projects && !failed && <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>}
      {projects && active.length === 0 && <EmptyState title="No projects yet" description="Group tasks that belong together, like a house move or a product launch." action={<Button onClick={() => setCreating(true)}>Create a project</Button>} />}
      {active.length > 0 && <ul className="divide-y border-y">{active.map(row)}</ul>}
      {archived.length > 0 && <details className="mt-8"><summary className="w-fit rounded text-sm font-semibold text-muted-foreground hover:text-foreground">Archived ({archived.length})</summary><ul className="mt-2 divide-y border-y">{archived.map(row)}</ul></details>}
      <ProjectDialog open={creating} onClose={() => setCreating(false)} onSaved={(p) => setProjects((prev) => [...(prev ?? []), p])} />
    </div>
  );
}
