'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, MoreHorizontal, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { ProjectDialog } from '@/components/projects/ProjectDialog';
import { KanbanBoard, KanbanSkeleton } from '@/components/tasks/KanbanBoard';
import { NewTaskDialog, TASK_SELECT, type TaskMember } from '@/components/tasks/NewTaskDialog';
import { TaskRows } from '@/components/tasks/TaskRows';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Segmented } from '@/components/ui/segmented';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useTaskMove } from '@/lib/hooks/useTaskMove';
import { useTaskStatuses } from '@/lib/hooks/useTaskStatuses';
import { useUIStore } from '@/lib/stores/ui-store';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { getInitials } from '@/lib/utils';
import type { Project, Task, WorkspaceRole } from '@/types';

type Person = TaskMember & { role: WorkspaceRole };

export default function ProjectPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const openTask = useUIStore((s) => s.setTaskDetailOpen);
  const workspaceId = currentWorkspace?.id;
  const { statuses } = useTaskStatuses(workspaceId);
  const [project, setProject] = useState<Project | null | undefined>();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [joined, setJoined] = useState<{ id: string; user_id: string }[]>([]);
  const [view, setView] = useState<'board' | 'list'>('list');
  const [adding, setAdding] = useState<{ status?: string } | null>(null);
  const [panel, setPanel] = useState<'people' | 'edit' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);
  const move = useTaskMove(tasks, setTasks, statuses);
  const isAdmin = people.some((p) => p.user_id === currentUser?.id && (p.role === 'admin' || p.role === 'owner'));
  const back = `/${currentWorkspace?.slug}/projects`;

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const [p, t, m, j] = await Promise.all([
      db.from('projects').select('*').eq('id', projectId).eq('workspace_id', workspaceId).maybeSingle(),
      db.from('tasks').select(TASK_SELECT).eq('project_id', projectId).order('position'),
      db.from('workspace_members').select('user_id, role, profile:profiles(full_name, email, avatar_url)').eq('workspace_id', workspaceId),
      db.from('project_members').select('id, user_id').eq('project_id', projectId),
    ]);
    setProject((p.data as Project) ?? null);
    setTasks((t.data as unknown as Task[]) ?? []);
    setPeople((m.data as unknown as Person[]) ?? []);
    setJoined(j.data ?? []);
  }, [db, workspaceId, projectId]);
  useEffect(() => { void load(); }, [load]);
  useRealtimeRefresh([
    { table: 'projects', filter: `id=eq.${projectId}` }, { table: 'tasks', filter: `project_id=eq.${projectId}` }, { table: 'project_members', filter: `project_id=eq.${projectId}` },
  ], load, !!workspaceId);

  const addPerson = async (userId: string) => {
    const { error } = await db.from('project_members').insert({ project_id: projectId, user_id: userId, role: 'member' });
    if (error) { toast.error('They could not be added.'); return; }
    if (userId !== currentUser?.id) {
      await db.from('notifications').insert({
        user_id: userId, type: 'project_invite', title: `You were added to ${project!.name}`, body: `By ${currentUser!.full_name || currentUser!.email}`,
        link: `${back}/${projectId}`, actor_id: currentUser!.id, workspace_id: workspaceId,
      });
    }
    void load();
  };
  const removePerson = async (id: string) => {
    const { error } = await db.from('project_members').delete().eq('id', id);
    if (error) toast.error('They could not be removed.');
    void load();
  };
  const archive = async () => {
    const status = project!.status === 'archived' ? 'active' : 'archived';
    const { data, error } = await db.from('projects').update({ status }).eq('id', projectId).select().maybeSingle();
    if (error || !data) { toast.error('The project could not be changed.'); return; }
    setProject(data as Project);
    toast.success(status === 'archived' ? 'Project archived' : 'Project is active again');
  };
  const remove = async () => {
    setBusy(true);
    const { data, error } = await db.from('projects').delete().eq('id', projectId).select('id');
    setBusy(false);
    if (error || !data?.length) { toast.error('Only an admin can delete a project.'); return; }
    router.replace(back);
  };

  const backLink = <Link href={back} className="-ml-2 mb-3 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ArrowLeft className="h-4 w-4" aria-hidden /> All projects</Link>;
  if (project === undefined) return <div>{backLink}<KanbanSkeleton /></div>;
  if (project === null) return <div>{backLink}<EmptyState title="This project does not exist" description="It may have been deleted, or it is in another workspace." /></div>;
  const joinedPeople = joined.map((j) => ({ ...j, person: people.find((p) => p.user_id === j.user_id) })).filter((j) => j.person);
  const nameOf = (p?: Person) => p?.profile?.full_name || p?.profile?.email || 'Teammate';

  return (
    <div>
      {backLink}
      <PageHeader
        title={<span className="flex items-center gap-3"><span className="h-4 w-4 shrink-0 rounded-[5px]" style={{ background: project.color }} aria-hidden />{project.name}</span>}
        description={project.description}
        actions={
          <>
            <button type="button" onClick={() => setPanel('people')} aria-label={`People on this project: ${joinedPeople.length}`} className="flex h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="flex -space-x-2">{joinedPeople.slice(0, 4).map((j) => <Avatar key={j.id} className="h-7 w-7 border-2 border-background"><AvatarImage src={j.person!.profile?.avatar_url || ''} alt="" /><AvatarFallback className="text-[11px]">{getInitials(nameOf(j.person))}</AvatarFallback></Avatar>)}</span>
              {joinedPeople.length ? 'People' : 'Add people'}
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="More"><MoreHorizontal aria-hidden /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setPanel('edit')}>Edit project</DropdownMenuItem>
                <DropdownMenuItem onSelect={archive}>{project.status === 'archived' ? 'Make active again' : 'Archive'}</DropdownMenuItem>
                {isAdmin && <DropdownMenuItem onSelect={() => setPanel('delete')} className="text-destructive focus:text-destructive">Delete</DropdownMenuItem>}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button onClick={() => setAdding({})}><Plus aria-hidden /> New task</Button>
          </>
        }
      />
      {tasks.length === 0 ? (
        <EmptyState title="No tasks in this project" description='Add the first one, or use "Break it down" in Tools to plan the whole thing.' action={<Button onClick={() => setAdding({})}>Add a task</Button>} />
      ) : (
        <>
          <div className="mb-5"><Segmented id="project" value={view} onChange={setView} options={[{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }]} /></div>
          {view === 'list' ? <TaskRows tasks={tasks} columns={statuses} onOpen={(id) => openTask(true, id)} />
            : <KanbanBoard tasks={tasks} columns={statuses} onTaskClick={(id) => openTask(true, id)} onMove={move} onAdd={(status) => setAdding({ status })} />}
        </>
      )}

      <NewTaskDialog open={!!adding} status={adding?.status} projectId={projectId} projects={[project]} members={people} onClose={() => setAdding(null)} onCreated={() => void load()} />
      <ProjectDialog open={panel === 'edit'} project={project} onClose={() => setPanel(null)} onSaved={setProject} />
      <Dialog open={panel === 'people'} onOpenChange={(o) => !o && setPanel(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-left"><DialogTitle>People on this project</DialogTitle><DialogDescription>{isAdmin ? 'Everyone in the workspace can see it. People here are the ones working on it.' : 'Ask an admin to add or remove people.'}</DialogDescription></DialogHeader>
          <ul className="max-h-80 divide-y overflow-y-auto">
            {people.map((p) => {
              const link = joined.find((j) => j.user_id === p.user_id);
              if (!link && !isAdmin) return null;
              return (
                <li key={p.user_id} className="flex min-h-12 items-center gap-3 py-1.5">
                  <Avatar className="h-8 w-8"><AvatarImage src={p.profile?.avatar_url || ''} alt="" /><AvatarFallback className="text-xs">{getInitials(nameOf(p))}</AvatarFallback></Avatar>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{nameOf(p)}</span>
                  {isAdmin && (link
                    ? <Button size="icon" variant="ghost" aria-label={`Remove ${nameOf(p)}`} onClick={() => removePerson(link.id)}><X aria-hidden /></Button>
                    : <Button size="sm" variant="outline" className="h-9" onClick={() => addPerson(p.user_id)}>Add</Button>)}
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
      <Dialog open={panel === 'delete'} onOpenChange={(o) => !o && !busy && setPanel(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader className="text-left"><DialogTitle>Delete {project.name}?</DialogTitle><DialogDescription>{tasks.length ? `Its ${tasks.length} ${tasks.length === 1 ? 'task is' : 'tasks are'} deleted too. ` : ''}This cannot be undone.</DialogDescription></DialogHeader>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setPanel(null)} disabled={busy}>Keep it</Button><Button variant="destructive" onClick={remove} loading={busy}>Delete project</Button></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
