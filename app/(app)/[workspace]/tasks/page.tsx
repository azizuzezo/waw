'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus, Search } from 'lucide-react';
import { KanbanBoard, KanbanSkeleton } from '@/components/tasks/KanbanBoard';
import { NewTaskDialog, TASK_SELECT, type TaskMember } from '@/components/tasks/NewTaskDialog';
import { TaskRows } from '@/components/tasks/TaskRows';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Segmented } from '@/components/ui/segmented';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useRealtimeTasks } from '@/lib/hooks/useRealtimeTasks';
import { useTaskMove } from '@/lib/hooks/useTaskMove';
import { useTaskStatuses } from '@/lib/hooks/useTaskStatuses';
import { useWorkspaceRole } from '@/lib/hooks/useWorkspaceRole';
import { useUIStore } from '@/lib/stores/ui-store';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';
import type { Project, Task } from '@/types';

type View = 'board' | 'list';

export default function TasksPage() {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const { canEdit } = useWorkspaceRole();
  const openTask = useUIStore((s) => s.setTaskDetailOpen);
  const params = useSearchParams();
  const workspaceId = currentWorkspace?.id;
  const { statuses, loading: columnsLoading } = useTaskStatuses(workspaceId);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<TaskMember[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [query, setQuery] = useState('');
  const [mine, setMine] = useState(params.get('mine') === '1');
  const [project, setProject] = useState('');
  const [view, setView] = useState<View>('board');
  const [creating, setCreating] = useState<{ status?: string } | null>(params.get('new') === '1' ? {} : null);
  const move = useTaskMove(tasks, setTasks, statuses);
  useRealtimeTasks(workspaceId, setTasks);

  const loadAround = useCallback(async () => {
    if (!workspaceId) return;
    const [p, m] = await Promise.all([
      db.from('projects').select('*').eq('workspace_id', workspaceId).eq('status', 'active').order('created_at'),
      db.from('workspace_members').select('user_id, profile:profiles(full_name, avatar_url, email)').eq('workspace_id', workspaceId),
    ]);
    setProjects((p.data as Project[]) ?? []);
    setMembers((m.data as unknown as TaskMember[]) ?? []);
  }, [db, workspaceId]);
  const load = useCallback(async () => {
    if (!workspaceId) return;
    setState('loading');
    const [{ data, error }] = await Promise.all([db.from('tasks').select(TASK_SELECT).eq('workspace_id', workspaceId).order('created_at', { ascending: false }), loadAround()]);
    setTasks((data as unknown as Task[]) ?? []);
    setState(error ? 'failed' : 'ready');
  }, [db, workspaceId, loadAround]);
  useEffect(() => { void load(); }, [load]);
  useRealtimeRefresh([{ table: 'projects', filter: `workspace_id=eq.${workspaceId}` }, { table: 'workspace_members', filter: `workspace_id=eq.${workspaceId}` }], loadAround, !!workspaceId);

  // The board is hard to use on a phone, so phones start with the list.
  useEffect(() => {
    if (!currentUser) return;
    if (window.innerWidth < 768) { setView('list'); return; }
    db.from('user_preferences').select('default_view').eq('user_id', currentUser.id).maybeSingle()
      .then(({ data }) => { if (data?.default_view === 'list') setView('list'); });
  }, [db, currentUser]);
  const changeView = (next: View) => {
    setView(next);
    if (currentUser) void db.from('user_preferences').upsert({ user_id: currentUser.id, default_view: next === 'board' ? 'kanban' : 'list' }, { onConflict: 'user_id' }).then(() => {});
  };

  const q = query.trim().toLowerCase();
  const number = /^#?(\d+)$/.exec(q)?.[1];
  const shown = tasks.filter((t) => (!q || t.title.toLowerCase().includes(q) || (number && t.task_number === Number(number)))
    && (!mine || t.assignee_id === currentUser?.id) && (!project || t.project_id === project));

  return (
    <div>
      <PageHeader title="Tasks" actions={canEdit ? <Button size="lg" onClick={() => setCreating({})}><Plus aria-hidden /> New task</Button> : undefined} />
      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-44 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden />
          <Input type="search" aria-label="Search tasks" placeholder="Title or number" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-10" />
        </div>
        {projects.length > 1 && <select aria-label="Project" value={project} onChange={(e) => setProject(e.target.value)} className={cn(selectClass, 'w-auto max-w-44')}><option value="">All projects</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
        {members.length > 1 && <Segmented id="owner" value={mine ? 'mine' : 'all'} onChange={(v) => setMine(v === 'mine')} options={[{ value: 'all', label: 'Everyone' }, { value: 'mine', label: 'Mine' }]} />}
        <Segmented id="view" className="ml-auto" value={view} onChange={changeView} options={[{ value: 'board', label: 'Board' }, { value: 'list', label: 'List' }]} />
      </div>

      {state === 'failed' ? <p role="alert" className="rounded-3xl bg-muted p-6 text-sm">Tasks could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>
        : state === 'loading' || columnsLoading ? <KanbanSkeleton />
        : tasks.length === 0 ? <EmptyState title="No tasks yet" description={canEdit ? 'Add one here, or paste a message into Tools and let Waw find them.' : 'Nothing has been added yet.'} action={canEdit ? <Button onClick={() => setCreating({})}>Add the first task</Button> : undefined} />
        : shown.length === 0 ? <EmptyState title="No task matches" action={<Button variant="outline" onClick={() => { setQuery(''); setMine(false); setProject(''); }}>Show all tasks</Button>} />
        : view === 'list' ? <TaskRows tasks={shown} columns={statuses} onOpen={(id) => openTask(true, id)} showProject />
        : <KanbanBoard tasks={shown} columns={statuses} onTaskClick={(id) => openTask(true, id)} onMove={move} onAdd={(status) => setCreating({ status })} canEdit={canEdit} />}

      {canEdit && <NewTaskDialog open={!!creating} status={creating?.status} onClose={() => setCreating(null)} projects={projects} members={members}
        onCreated={(task) => { setTasks((prev) => [task, ...prev.filter((t) => t.id !== task.id)]); void loadAround(); }} />}
    </div>
  );
}
