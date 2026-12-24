'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Check, Copy, FileText, Inbox, Loader2, Sparkles, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { createClient } from '@/lib/db/client';
import { useTaskStatuses } from '@/lib/hooks/useTaskStatuses';
import { useT } from '@/lib/i18n/useT';
import { FILE_TYPES, MAX_FILE_BYTES, MAX_TEXT, type InboxResult, type SuggestedTask } from '@/lib/inbox/types';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';
import type { TaskPriority } from '@/types';

type Row = SuggestedTask & { id: number; include: boolean };
interface Member { id: string; name: string }

const PRIORITIES: { value: TaskPriority; labelKey: string }[] = [
  { value: 'urgent', labelKey: 'priorityUrgent' },
  { value: 'high', labelKey: 'priorityHigh' },
  { value: 'medium', labelKey: 'priorityMedium' },
  { value: 'low', labelKey: 'priorityLow' },
];

const FIELD = 'h-9 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring';

const localToday = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Throws the API's error code, which maps to an `err_*` message. */
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'generic');
  return body;
}

export default function InboxPage() {
  const t = useT('inbox');
  const tt = useT('tasks');
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const { defaultKey } = useTaskStatuses(currentWorkspace?.id);
  const db = createClient();

  const [text, setText] = useState('');
  const [source, setSource] = useState<string | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<InboxResult | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [reply, setReply] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedCount, setSavedCount] = useState(0);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [projectId, setProjectId] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  const workspaceId = currentWorkspace?.id;
  useEffect(() => {
    if (!workspaceId) return;
    (async () => {
      const [{ data: p }, { data: m }] = await Promise.all([
        db.from('projects').select('id, name').eq('workspace_id', workspaceId).eq('status', 'active').order('created_at'),
        db.from('workspace_members').select('user_id, profile:profiles(full_name, email)').eq('workspace_id', workspaceId),
      ]);
      const list = (p ?? []) as { id: string; name: string }[];
      setProjects(list);
      setProjectId(list[0]?.id ?? '');
      setMembers(((m ?? []) as any[]).map((x) => ({ id: x.user_id, name: x.profile?.full_name || x.profile?.email || '' })));
    })();
  }, [db, workspaceId]);

  const showError = (error: unknown) => {
    const key = `err_${error instanceof Error ? error.message : 'generic'}`;
    const message = t(key);
    toast.error(message === key ? t('err_generic') : message);
  };

  const readFile = async (file: File | undefined) => {
    if (!file || reading) return;
    if (!FILE_TYPES.includes(file.type)) return showError(new Error('unsupported_file'));
    if (file.size === 0 || file.size > MAX_FILE_BYTES) return showError(new Error('file_too_large'));
    setReading(file.name);
    setSource(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const { job } = await api<{ job: string }>('/api/inbox/parse', { method: 'POST', body: form });
      const deadline = Date.now() + 120_000;
      while (Date.now() < deadline) {
        await wait(1500);
        const { text: found } = await api<{ text: string | null }>(`/api/inbox/parse?job=${encodeURIComponent(job)}`);
        if (found === null) continue;
        if (!found) throw new Error('no_text');
        setText(found);
        setSource(file.name);
        return;
      }
      throw new Error('read_failed');
    } catch (error) {
      showError(error);
    } finally {
      setReading(null);
    }
  };

  const analyze = async () => {
    if (!workspaceId || !text.trim()) return;
    setAnalyzing(true);
    setSavedCount(0);
    try {
      const found = await api<InboxResult>('/api/inbox/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, text, today: localToday() }),
      });
      setResult(found);
      setRows(found.tasks.map((task, id) => ({ ...task, id, include: true })));
      setReply(found.replyDraft ?? '');
    } catch (error) {
      showError(error);
    } finally {
      setAnalyzing(false);
    }
  };

  const chosen = rows.filter((r) => r.include && r.title.trim());

  const addToBoard = async () => {
    if (!workspaceId || !currentUser || !defaultKey || chosen.length === 0) return;
    setSaving(true);
    try {
      let target = projectId;
      if (!target) {
        const { data, error } = await db
          .from('projects')
          .insert({ workspace_id: workspaceId, name: 'Inbox', color: '#106CD8', status: 'active', created_by: currentUser.id })
          .select('id, name')
          .single();
        if (error) throw error;
        target = data.id;
        setProjects([data]);
        setProjectId(data.id);
      }
      const { data: created, error } = await db
        .from('tasks')
        .insert(chosen.map((r) => ({
          workspace_id: workspaceId,
          project_id: target,
          title: r.title.trim(),
          description_text: r.detail,
          description: r.detail
            ? { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: r.detail }] }] }
            : null,
          status: defaultKey,
          priority: r.priority,
          due_date: r.dueDate,
          assignee_id: r.assigneeId,
          created_by: currentUser.id,
        })))
        .select('id, title, task_number, assignee_id');
      if (error) throw error;

      const forOthers = (created as { title: string; task_number: number; assignee_id: string | null }[])
        .filter((task) => task.assignee_id && task.assignee_id !== currentUser.id);
      if (forOthers.length) {
        await db.from('notifications').insert(forOthers.map((task) => ({
          user_id: task.assignee_id,
          type: 'task_assigned',
          title: tt('assignNotificationTitle'),
          body: tt('assignNotificationBody')
            .replace('{title}', task.title)
            .replace('{name}', currentUser.full_name || currentUser.email),
          link: `/${currentWorkspace!.slug}/tasks/${task.task_number}`,
          actor_id: currentUser.id,
          workspace_id: workspaceId,
        })));
      }
      setSavedCount(created.length);
      setRows([]);
      toast.success(t('added').replace('{count}', String(created.length)));
    } catch (error) {
      console.error(error);
      showError(new Error('generic'));
    } finally {
      setSaving(false);
    }
  };

  const update = (id: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const busy = !!reading || analyzing;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t('title')}</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t('subtitle')}</p>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        {/* What came in */}
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); readFile(e.dataTransfer.files[0]); }}
            className={cn(
              'flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-4 transition-colors',
              dragging ? 'border-primary bg-primary/5' : 'border-border',
            )}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              {reading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
            </span>
            <div className="min-w-0 text-sm" aria-live="polite">
              {reading ? (
                <p className="truncate font-medium text-foreground">{t('readingFile').replace('{name}', reading)}</p>
              ) : (
                <p className="text-foreground">
                  {t('dropIdle')}{' '}
                  <button
                    type="button"
                    onClick={() => fileInput.current?.click()}
                    disabled={busy}
                    className="font-semibold text-primary underline-offset-2 hover:underline"
                  >
                    {t('dropBrowse')}
                  </button>
                </p>
              )}
              <p className="mt-0.5 text-xs text-muted-foreground">{t('dropHint')}</p>
            </div>
            <input
              ref={fileInput}
              type="file"
              accept={FILE_TYPES.join(',')}
              className="hidden"
              onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ''; }}
            />
          </div>

          {source && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <FileText className="h-3.5 w-3.5 shrink-0 text-primary" /> {t('readDone').replace('{name}', source)}
            </p>
          )}

          <textarea
            aria-label={t('textLabel')}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => {
              const image = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'));
              if (image) { e.preventDefault(); readFile(image); }
            }}
            maxLength={MAX_TEXT}
            disabled={!!reading}
            placeholder={t('textPlaceholder')}
            className="min-h-[260px] w-full resize-y rounded-xl border border-input bg-background p-3.5 text-sm leading-6 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={analyze} disabled={busy || !text.trim()} className="gap-2">
              {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {analyzing ? t('analyzing') : t('analyzeButton')}
            </Button>
            {!text && (
              <Button variant="ghost" onClick={() => setText(t('exampleText'))} disabled={busy}>{t('exampleButton')}</Button>
            )}
            <span className="ml-auto text-xs text-muted-foreground">{t('poweredBy')}</span>
          </div>
        </section>

        {/* What to do about it */}
        <div className="space-y-4" aria-live="polite">
          {!result && <EmptyState icon={Inbox} title={t('emptyTitle')} description={t('emptyDesc')} className="min-h-[300px]" />}

          {result && (
            <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm leading-6 text-foreground">{result.summary}</p>
                <span className="shrink-0 rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
                  {t(`category_${result.category}`)}
                </span>
              </div>

              {savedCount > 0 ? (
                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                  <Check className="h-4 w-4" /> {t('added').replace('{count}', String(savedCount))}
                  <Link href={`/${currentWorkspace?.slug}/tasks`} className="ml-auto font-semibold underline underline-offset-2">
                    {t('openBoard')}
                  </Link>
                </div>
              ) : rows.length === 0 ? (
                <div className="rounded-xl bg-muted/50 px-4 py-3">
                  <p className="text-sm font-semibold text-foreground">{t('noTasksTitle')}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{t('noTasksDesc')}</p>
                </div>
              ) : (
                <>
                  <h2 className="text-sm font-semibold text-foreground">{t('tasksHeading')}</h2>
                  <ul className="space-y-3">
                    {rows.map((row) => (
                      <li
                        key={row.id}
                        className={cn('flex gap-3 rounded-xl border border-border p-3 transition-opacity', !row.include && 'opacity-50')}
                      >
                        <input
                          type="checkbox"
                          aria-label={t('includeTask')}
                          checked={row.include}
                          onChange={(e) => update(row.id, { include: e.target.checked })}
                          className="mt-2.5 h-4 w-4 shrink-0 accent-[#106CD8]"
                        />
                        <div className="min-w-0 flex-1 space-y-2">
                          <Input
                            aria-label={t('taskTitle')}
                            value={row.title}
                            onChange={(e) => update(row.id, { title: e.target.value })}
                            className="h-9 font-medium"
                          />
                          {row.detail && <p className="px-1 text-xs leading-5 text-muted-foreground">{row.detail}</p>}
                          <div className="flex flex-wrap gap-2">
                            <input
                              type="date"
                              aria-label={t('dueDate')}
                              value={row.dueDate ?? ''}
                              onChange={(e) => update(row.id, { dueDate: e.target.value || null })}
                              className={FIELD}
                            />
                            <select
                              aria-label={t('priority')}
                              value={row.priority}
                              onChange={(e) => update(row.id, { priority: e.target.value as TaskPriority })}
                              className={FIELD}
                            >
                              {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{tt(p.labelKey)}</option>)}
                            </select>
                            <select
                              aria-label={t('assignee')}
                              value={row.assigneeId ?? ''}
                              onChange={(e) => update(row.id, { assigneeId: e.target.value || null })}
                              className={cn(FIELD, 'max-w-[180px]')}
                            >
                              <option value="">{t('unassigned')}</option>
                              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                            </select>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                      {t('projectLabel')}
                      <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={cn(FIELD, 'max-w-[200px]')}>
                        {projects.length === 0 && <option value="">{t('projectNew')}</option>}
                        {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </label>
                    <Button onClick={addToBoard} disabled={saving || chosen.length === 0} className="ml-auto gap-2">
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                      {t('addButton').replace('{count}', String(chosen.length))}
                    </Button>
                  </div>
                </>
              )}
            </section>
          )}

          {result?.replyDraft && (
            <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">{t('replyHeading')}</h2>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={async () => { await navigator.clipboard.writeText(reply); toast.success(t('copied')); }}
                >
                  <Copy className="h-3.5 w-3.5" /> {t('copyReply')}
                </Button>
              </div>
              <textarea
                aria-label={t('replyHeading')}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                rows={5}
                className="w-full resize-y rounded-xl border border-input bg-background p-3 text-sm leading-6 text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
