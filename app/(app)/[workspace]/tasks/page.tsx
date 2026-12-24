'use client';

import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { useUIStore } from '@/lib/stores/ui-store';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckSquare, Search, Plus, LayoutGrid, ListTodo, Calendar, Settings2,
} from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { Segmented } from '@/components/ui/segmented';
import { LinkPendingIcon } from '@/components/layout/NavFeedback';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createClient } from '@/lib/db/client';
import { toast } from 'sonner';
import type { Task, Project, TaskStatus, TaskPriority } from '@/types';
import { extractMentionIds } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { KanbanBoard, KanbanSkeleton } from '@/components/tasks/KanbanBoard';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useTaskStatuses } from '@/lib/hooks/useTaskStatuses';
import { useCustomFields } from '@/lib/hooks/useCustomFields';
import { useRealtimeTasks } from '@/lib/hooks/useRealtimeTasks';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useT } from '@/lib/i18n/useT';
import { RichTextEditor, type RichTextValue } from '@/components/editor/RichTextEditor';
import { notifyCollaborationEmail } from '@/lib/client/notify-email';
import { notifyWhatsAppUpdate } from '@/lib/client/notify-whatsapp';
import { taskPath, taskRef } from '@/lib/tasks/meta';

export default function TasksPage() {
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const { setTaskDetailOpen } = useUIStore();
  const { statuses, doneKeys, defaultKey, loading: statusesLoading } = useTaskStatuses(currentWorkspace?.id);
  const { fields: customFields } = useCustomFields(currentWorkspace?.id);
  const t = useT('tasks');
  const tc = useT('common');

  const [tasks, setTasks] = useState<Task[]>([]);
  // Live-sync the board: a task created/moved/deleted by a teammate shows up
  // immediately, no manual refresh needed.
  useRealtimeTasks(currentWorkspace?.id, setTasks);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  // Deep links from the dashboard: ?new=1 opens the create form, ?mine=1
  // filters to the user's tasks, ?col=<key> brings that column into view.
  // Params stay in the URL: they are part of the page's segment key, so
  // stripping them would remount the page and undo what they just set.
  const searchParams = useSearchParams();
  const [onlyMine, setOnlyMine] = useState(() => searchParams.get('mine') === '1');
  const [focusColumn] = useState<string | null>(() => searchParams.get('col'));
  // Kanban is the default view (matches user_preferences.default_view's own
  // DB default) — a per-user override to 'list' is read below if one exists.
  const [view, setView] = useState<'list' | 'board'>('board');

  // Create task modal form state
  const [createOpen, setCreateOpen] = useState(() => searchParams.get('new') === '1');
  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState('');
  const [status, setStatus] = useState<TaskStatus>('');
  const [priority, setPriority] = useState<TaskPriority>('no_priority');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const descriptionRef = useRef<RichTextValue>({ json: null, text: '' });
  const [descKey, setDescKey] = useState(0); // bump to reset the description composer after creating
  const [members, setMembers] = useState<any[]>([]);
  const [creating, setCreating] = useState(false);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});

  const mentionUsers = members
    .filter((m) => m.profile)
    .map((m) => ({ id: m.user_id as string, label: (m.profile?.full_name || m.profile?.email) as string }));

  // Once the workspace's columns load, default the create-form's status to
  // the first column (matches whatever an admin has set up, not a
  // hardcoded 'backlog').
  useEffect(() => { if (!status && defaultKey) setStatus(defaultKey); }, [defaultKey, status]);

  // Admin-configured default assignee (Settings > Workspace) pre-fills the
  // create form — still changeable per task, just not blank by default.
  useEffect(() => {
    if (!assigneeId && currentWorkspace?.default_assignee_id) setAssigneeId(currentWorkspace.default_assignee_id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkspace]);

  const db = createClient();

  const openCreateIn = (statusKey: TaskStatus) => {
    setStatus(statusKey);
    setCreateOpen(true);
  };

  // Load tasks, projects and members
  const loadTasksAndProjects = async (silent = false) => {
    if (!currentWorkspace) return;
    try {
      if (!silent) setLoading(true);

      // Fetch projects for reference
      const { data: projData } = await db
        .from('projects')
        .select('*')
        .eq('workspace_id', currentWorkspace.id);
      
      setProjects((projData as Project[]) || []);
      if (projData && projData.length > 0) {
        setProjectId((prev) => prev || projData[0].id);
      }

      // Fetch workspace members
      const { data: memData } = await db
        .from('workspace_members')
        .select('user_id, profile:profiles(id, full_name, avatar_url, email)')
        .eq('workspace_id', currentWorkspace.id);
      
      setMembers(memData || []);

      // Fetch workspace tasks
      const { data: tasksData } = await db
        .from('tasks')
        .select('*, assignee:assignee_id(full_name, avatar_url), creator:created_by(id, full_name, avatar_url, email), project:projects(name, color)')
        .eq('workspace_id', currentWorkspace.id)
        .order('created_at', { ascending: false });

      setTasks((tasksData as Task[]) || []);
    } catch (err) {
      console.error('Error loading tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasksAndProjects();
  }, [currentWorkspace]);

  // Projects and roster changes (rename, new project, member joined) show up
  // live; tasks themselves are handled by useRealtimeTasks above.
  useRealtimeRefresh(
    [
      { table: 'projects', filter: `workspace_id=eq.${currentWorkspace?.id}` },
      { table: 'workspace_members', filter: `workspace_id=eq.${currentWorkspace?.id}` },
    ],
    () => { loadTasksAndProjects(true); },
    !!currentWorkspace?.id,
  );

  // Respect a saved per-user view preference if one exists; otherwise the
  // 'board' state above (matching user_preferences.default_view's own
  // default of 'kanban') stands.
  useEffect(() => {
    if (!currentUser) return;
    db
      .from('user_preferences')
      .select('default_view')
      .eq('user_id', currentUser.id)
      .maybeSingle()
      .then(({ data }: { data: { default_view: string } | null }) => {
        // A ?col= deep link asked for the board; it wins over the saved view.
        if (data?.default_view === 'list' && !focusColumn) setView('list');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  // Switching views also saves it as the user's preference for next time.
  const changeView = (next: 'list' | 'board') => {
    setView(next);
    if (!currentUser) return;
    db
      .from('user_preferences')
      .upsert({ user_id: currentUser.id, default_view: next === 'board' ? 'kanban' : 'list' }, { onConflict: 'user_id' })
      .then(() => {});
  };

  // Create Task handler
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !projectId || !currentWorkspace || !currentUser) return;
    setCreating(true);

    try {
      const { data, error } = await db
        .from('tasks')
        .insert({
          workspace_id: currentWorkspace.id,
          project_id: projectId,
          title: title.trim(),
          status,
          priority,
          due_date: dueDate || null,
          assignee_id: assigneeId || null,
          created_by: currentUser.id,
          description: descriptionRef.current.json,
          description_text: descriptionRef.current.text || null,
        })
        .select('*, assignee:assignee_id(full_name, avatar_url), creator:created_by(id, full_name, avatar_url, email), project:projects(name, color)')
        .single();

      if (error) throw error;

      // Save any custom field values that were filled in.
      const valueRows = Object.entries(fieldValues)
        .filter(([, v]) => v.trim() !== '')
        .map(([fieldId, v]) => ({ task_id: data.id, field_id: fieldId, value: v }));
      if (valueRows.length) {
        await db.from('task_custom_field_values').insert(valueRows);
      }

      // Send notification to assignee if assigned to someone else
      if (assigneeId && assigneeId !== currentUser.id) {
        await db.from('notifications').insert({
          user_id: assigneeId,
          type: 'task_assigned',
          title: t('assignNotificationTitle'),
          body: t('assignNotificationBody')
            .replace('{title}', title)
            .replace('{name}', currentUser.full_name || currentUser.email),
          link: taskPath(currentWorkspace.slug, data.task_number),
          actor_id: currentUser.id,
          workspace_id: currentWorkspace.id,
        });
      }

      // Notify anyone @mentioned in the description (the assignee already
      // got their own notification above, so skip a duplicate for them).
      const mentionIds = extractMentionIds(descriptionRef.current.json)
        .filter((id) => id !== currentUser.id && id !== assigneeId);
      if (mentionIds.length) {
        await db.from('notifications').insert(
          mentionIds.map((userId) => ({
            user_id: userId,
            type: 'mention',
            title: t('mentionNotificationTitle'),
            body: t('mentionNotificationBody')
              .replace('{name}', currentUser.full_name || currentUser.email)
              .replace('{title}', title),
            link: taskPath(currentWorkspace.slug, data.task_number),
            actor_id: currentUser.id,
            workspace_id: currentWorkspace.id,
          }))
        );
      }

      if (mentionIds.length) {
        notifyCollaborationEmail({
          workspaceId: currentWorkspace.id,
          taskId: data.id,
          recipientIds: mentionIds,
          kind: 'mention',
          taskTitle: title.trim(),
          location: 'description',
        });
      }

      toast.success(t('createSuccessToast'));
      notifyWhatsAppUpdate({ workspaceId: currentWorkspace.id, event: 'task.created', taskId: data.id });
      setTasks((prev) => [data as Task, ...prev]);
      setCreateOpen(false);
      setTitle('');
      setDueDate('');
      setStatus(defaultKey);
      setPriority('no_priority');
      setAssigneeId(currentWorkspace?.default_assignee_id || '');
      descriptionRef.current = { json: null, text: '' };
      setDescKey((k) => k + 1);
      setFieldValues({});
    } catch (err: any) {
      toast.error(tc('errorContactSupport'));
    } finally {
      setCreating(false);
    }
  };

  // Persist a Kanban drag from the board view.
  const handleMove = async (taskId: string, status: TaskStatus, position: number) => {
    const previous = tasks.find((t) => t.id === taskId);
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status, position } : t)));
    const { error } = await db
      .from('tasks')
      .update({
        status,
        position,
        completed_at: doneKeys.has(status) ? new Date().toISOString() : null,
      })
      .eq('id', taskId);
    if (error) {
      // Put the card back where it was so the board never shows an unsaved move.
      if (previous) setTasks((prev) => prev.map((t) => (t.id === taskId ? previous : t)));
      toast.error(t('moveErrorToast'));
      return;
    }
    if (previous && previous.status !== status && currentWorkspace) {
      notifyWhatsAppUpdate({
        workspaceId: currentWorkspace.id,
        event: doneKeys.has(status) ? 'task.completed' : 'task.status_changed',
        taskId,
      });
    }
    // Let the creator know their task moved columns.
    if (previous && previous.status !== status && currentWorkspace && previous.creator?.id && previous.creator.id !== currentUser?.id) {
      notifyCollaborationEmail({
        workspaceId: currentWorkspace.id,
        taskId,
        recipientIds: [previous.creator.id],
        kind: 'status',
        taskTitle: previous.title,
        detail: statuses.find((s) => s.key === status)?.name || status,
      });
    }
  };

  // Search matches the title, or the task number ("#12" or "12").
  const q = searchQuery.trim().toLowerCase();
  const numberQuery = /^#?\d+$/.test(q) ? Number(q.replace('#', '')) : null;
  const filteredTasks = tasks.filter((t) =>
    (!q || t.title.toLowerCase().includes(q) || (numberQuery !== null && t.task_number === numberQuery)) &&
    (!onlyMine || (currentUser && t.assignee_id === currentUser.id))
  );
  const boardLoading = loading || statusesLoading;

  return (
    <div className="space-y-6">
      {/* Header action bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-foreground tracking-tight sm:text-3xl">
            {t('pageTitle')}
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            {t('pageSubtitle')}
          </p>
        </div>

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button variant="gradient" size="sm" className="gap-1" disabled={projects.length === 0}>
              <Plus className="h-4 w-4" /> {t('newTaskButton')}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckSquare className="h-5 w-5 text-primary" />
                {t('createDialogTitle')}
              </DialogTitle>
              <DialogDescription>
                {t('createDialogDescription')}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateTask} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Input
                  placeholder={t('createTitlePlaceholder')}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={creating}
                  required
                  className="h-10"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase">{t('projectLabel')}</label>
                  <select
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    className="w-full h-10 rounded-lg border border-input bg-background px-3 py-2 text-xs font-semibold text-neutral-850 focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground uppercase">{t('dueDateLabel')}</label>
                  <Input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    disabled={creating}
                    className="h-10 text-xs"
                  />
                </div>
              </div>

              {/* Status is selectable at creation time. It defaults to the
                  workspace's first Kanban column (see the effect above) but
                  can be changed here before submitting. */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase">{t('statusLabel')}</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  disabled={creating}
                  className="w-full h-10 rounded-lg border border-input bg-background px-3 py-2 text-xs font-semibold text-neutral-850 focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {statuses.map((s) => (
                    <option key={s.key} value={s.key}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase">{t('priorityLabel')}</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="w-full h-10 rounded-lg border border-input bg-background px-3 py-2 text-xs font-semibold text-neutral-850 focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="no_priority">No Priority</option>
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>

              {/* Assignee Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase">{t('assigneeLabel')}</label>
                <select
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  className="w-full h-10 rounded-lg border border-input bg-background px-3 py-2 text-xs font-semibold text-neutral-850 focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">{t('assigneeSelectPlaceholder')}</option>
                  {members.filter(m => m.profile).map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.profile?.full_name || m.profile?.email}
                    </option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase">{t('descriptionLabel')}</label>
                <RichTextEditor
                  key={`create-desc-${descKey}`}
                  content={null}
                  placeholder={t('descriptionPlaceholder')}
                  editable={!creating}
                  showToolbar={false}
                  onChange={(value) => { descriptionRef.current = value; }}
                  mentionUsers={mentionUsers}
                  className="rounded-lg border border-input text-xs"
                />
              </div>

              {/* Custom fields — admin-defined per workspace, Settings > Custom Fields */}
              {customFields.length > 0 && (
                <div className="space-y-3 border-t border-border/60 pt-3">
                  {customFields.map((f) => (
                    <div key={f.id} className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted-foreground uppercase">{f.name}</label>
                      {f.field_type === 'select' ? (
                        <select
                          value={fieldValues[f.id] || ''}
                          onChange={(e) => setFieldValues((v) => ({ ...v, [f.id]: e.target.value }))}
                          className="w-full h-10 rounded-lg border border-input bg-background px-3 py-2 text-xs font-semibold text-neutral-850 focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="">{t('selectPlaceholder')}</option>
                          {f.options.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          type={f.field_type === 'number' ? 'number' : f.field_type === 'date' ? 'date' : 'text'}
                          value={fieldValues[f.id] || ''}
                          onChange={(e) => setFieldValues((v) => ({ ...v, [f.id]: e.target.value }))}
                          disabled={creating}
                          className="h-10 text-xs"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              <Button type="submit" className="mt-2 h-11 w-full rounded-xl text-sm font-semibold" loading={creating} disabled={!title.trim()}>
                <Plus />
                {creating ? t('creatingButton') : t('createButton')}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search, owner filter & view toggle */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative basis-full sm:min-w-[200px] sm:max-w-sm sm:flex-1 sm:basis-auto">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label={t('searchPlaceholder')}
            placeholder={t('searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-11 rounded-xl pl-10"
          />
        </div>
        <Segmented
          id="owner"
          value={onlyMine ? 'mine' : 'all'}
          onChange={(v) => setOnlyMine(v === 'mine')}
          options={[
            { value: 'all', label: t('filterAll') },
            { value: 'mine', label: t('filterMine') },
          ]}
        />
        <Segmented
          id="view"
          className="ml-auto"
          value={view}
          onChange={(v) => changeView(v as 'list' | 'board')}
          options={[
            { value: 'board', label: t('viewBoardLabel'), icon: LayoutGrid },
            { value: 'list', label: t('viewListLabel'), icon: ListTodo },
          ]}
        />
      </div>

      {/* Tasks: board or list */}
      {view === 'board' && boardLoading ? (
        <KanbanSkeleton />
      ) : loading ? (
        <div className="space-y-3" aria-busy="true">
          <p className="flex items-center gap-2 text-xs font-semibold text-primary"><Spinner className="size-4" /> {t('boardLoading')}</p>
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      ) : view === 'board' && statuses.length === 0 ? (
        <EmptyState
          icon={LayoutGrid}
          title={t('noColumnsTitle')}
          description={t('noColumnsDesc')}
          action={
            <Button asChild variant="outline" size="sm" className="h-10 rounded-xl px-4">
              <Link href={`/${currentWorkspace?.slug}/settings`}>
                <LinkPendingIcon icon={Settings2} /> {t('noColumnsAction')}
              </Link>
            </Button>
          }
          className="mx-auto max-w-lg"
        />
      ) : view === 'board' ? (
        <KanbanBoard
          tasks={filteredTasks}
          columns={statuses}
          onTaskClick={(id) => setTaskDetailOpen(true, id)}
          onMove={handleMove}
          onAdd={projects.length > 0 ? openCreateIn : undefined}
          focusColumn={focusColumn}
        />
      ) : filteredTasks.length === 0 && tasks.length > 0 ? (
        <EmptyState
          icon={Search}
          title={t('noMatchTitle')}
          description={t('noMatchDesc')}
          action={
            <Button variant="outline" size="sm" className="h-10 rounded-xl px-4" onClick={() => { setSearchQuery(''); setOnlyMine(false); }}>
              {t('filterAll')}
            </Button>
          }
          className="mx-auto max-w-md"
        />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={t('emptyStateTitle')}
          description={t('emptyStateDescription')}
          action={
            <Button variant="gradient" size="sm" className="gap-1" onClick={() => setCreateOpen(true)} disabled={projects.length === 0}>
              <Plus className="h-4 w-4" /> {t('newTaskButton')}
            </Button>
          }
          className="max-w-md mx-auto"
        />
      ) : (
        <Card className="border border-border/80">
          <CardContent className="p-0 divide-y divide-border">
            {filteredTasks.map((task) => (
              <div 
                key={task.id}
                onClick={() => setTaskDetailOpen(true, task.id)}
                className="flex items-center justify-between p-4 hover:bg-muted/30 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: task.project?.color || '#106CD8' }} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate">
                      {task.task_number ? <span className="mr-1.5 font-mono font-semibold tabular-nums text-muted-foreground">{taskRef(task.task_number)}</span> : null}
                      {task.title}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1.5 font-medium">
                      <span>{task.project?.name}</span>
                      {task.due_date && (
                        <>
                          <span className="h-1 w-1 rounded-full bg-muted-foreground/30" />
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {new Date(task.due_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                          </span>
                        </>
                      )}
                      {task.creator && (
                        <>
                          <span className="h-1 w-1 rounded-full bg-muted-foreground/30" />
                          <span>{t('createdByPrefix')} {task.creator.full_name || task.creator.email}</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {(() => {
                    const s = statuses.find((x) => x.key === task.status);
                    return (
                      <span
                        className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase"
                        style={{ background: `${s?.color || '#6B7280'}1A`, color: s?.color || '#6B7280' }}
                      >
                        {s?.name || task.status}
                      </span>
                    );
                  })()}

                  {task.assignee?.avatar_url && (
                    <img 
                      src={task.assignee.avatar_url} 
                      alt={task.assignee.full_name || ''} 
                      className="h-5 w-5 rounded-full border shrink-0 object-cover" 
                    />
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
