'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Check } from 'lucide-react';
import { toast } from 'sonner';
import { CopyButton } from '@/components/tools/ToolOutput';
import { Block } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { Field, fieldClass, selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { MAX_TEXT, type InboxResult, type SuggestedTask } from '@/lib/ai/message-types';
import { api, errorText, today } from '@/lib/client/api';
import { addTasks } from '@/lib/client/save';
import { createClient } from '@/lib/db/client';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';
import type { TaskPriority } from '@/types';

type Row = SuggestedTask & { include: boolean };

const EXAMPLE = `Hi team, notes from today's call about the online store launch.

The edited product photos need to be uploaded by Monday. The hosting invoice (Rp 1,250,000) must be paid before the 27th or the site goes offline. Someone should also compare JNE and SiCepat shipping rates, no rush on that one.

Can you confirm you got this?

Thanks,
Sari`;

export default function MessageToTasksPage() {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const workspaceId = currentWorkspace?.id;
  const documentId = useSearchParams().get('document');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<InboxResult | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [reply, setReply] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(0);
  const [members, setMembers] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (!workspaceId) return;
    db.from('workspace_members').select('user_id, profile:profiles(full_name, email)').eq('workspace_id', workspaceId)
      .then(({ data }) => setMembers(((data ?? []) as unknown as { user_id: string; profile: { full_name: string | null; email: string } | null }[])
        .map((m) => ({ id: m.user_id, name: m.profile?.full_name || m.profile?.email || '' }))));
  }, [db, workspaceId]);
  useEffect(() => {
    if (!documentId) return;
    db.from('documents').select('body').eq('id', documentId).maybeSingle()
      .then(({ data }) => { if (data?.body) setText(String(data.body).slice(0, MAX_TEXT)); });
  }, [db, documentId]);

  const analyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !text.trim()) return;
    setBusy(true); setError(''); setSaved(0);
    try {
      const found = await api<InboxResult>('/api/tools/message', { workspaceId, text, today: today(), isDocument: !!documentId });
      setResult(found);
      setRows(found.tasks.map((t) => ({ ...t, include: true })));
      setReply(found.replyDraft ?? '');
    } catch (cause) {
      setResult(null);
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  };

  const chosen = rows.filter((r) => r.include && r.title.trim());
  const add = async () => {
    if (!currentWorkspace || !currentUser) return;
    setSaving(true);
    try {
      const created = await addTasks({ workspaceId: currentWorkspace.id, userId: currentUser.id }, chosen);
      const forOthers = created.filter((t) => t.assignee_id && t.assignee_id !== currentUser.id);
      if (forOthers.length) {
        await db.from('notifications').insert(forOthers.map((t) => ({
          user_id: t.assignee_id, type: 'task_assigned', title: `New task: ${t.title}`,
          body: `Assigned by ${currentUser.full_name || currentUser.email}`,
          link: `/${currentWorkspace.slug}/tasks/${t.task_number}`, actor_id: currentUser.id, workspace_id: currentWorkspace.id,
        })));
      }
      setSaved(created.length);
      setRows([]);
    } catch {
      toast.error('The tasks could not be added.');
    } finally {
      setSaving(false);
    }
  };
  const update = (i: number, patch: Partial<Row>) => setRows((prev) => prev.map((r, j) => (i === j ? { ...r, ...patch } : r)));

  return (
    <div>
      <Link href={`/${currentWorkspace?.slug}/tools`} className="-ml-2 inline-flex h-11 items-center gap-2 rounded-xl px-2 font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All tools
      </Link>
      <div className="mt-2 grid grid-cols-1 items-stretch gap-3 pb-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Block tone="mint" order={0}><form onSubmit={analyze} className="space-y-5">
          <div>
            <h1 className="display text-[2.5rem] sm:text-[3.25rem]">Message to tasks</h1>
            <p className="mt-3 pb-3 text-[17px] leading-snug text-muted-foreground">Finds every task, deadline and owner in a message, and drafts your reply.</p>
          </div>
          <Field label="Message" htmlFor="message">
            <textarea id="message" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_TEXT} rows={10} placeholder="Paste an email, a chat or meeting notes" className={`${fieldClass} grow max-h-[32rem] min-h-64 text-[17px] leading-snug`} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="xl" loading={busy} disabled={!text.trim()}>{busy ? 'Reading it' : 'Find the tasks'}</Button>
            {!text && <Button type="button" variant="ghost" size="xl" onClick={() => setText(EXAMPLE)}>Use an example</Button>}
          </div>
          <p className="text-sm text-muted-foreground">Is it on paper? <Link href={`/${currentWorkspace?.slug}/documents`} className="font-semibold text-primary hover:underline">Scan it in Documents</Link>.</p>
        </form></Block>

        <section aria-label="Result" aria-live="polite" aria-busy={busy} className="tone-fog rounded-3xl p-5 sm:rounded-4xl sm:p-7 lg:min-h-[32rem]">
          {busy && <div className="space-y-3"><Skeleton className="h-4 w-11/12 bg-border" /><Skeleton className="h-20 bg-border" /><Skeleton className="h-20 bg-border" /></div>}
          {!busy && error && <p role="alert" className="text-[15px]">{error}</p>}
          {!busy && !error && !result && <p className="max-w-md text-2xl font-semibold leading-tight tracking-[-0.03em] text-muted-foreground">The tasks show up here. Nothing goes on your board until you add it.</p>}
          {!busy && result && (
            <div className="space-y-6">
              <p className="text-[15px] leading-relaxed">{result.summary}</p>
              {saved > 0 ? (
                <p className="flex items-center gap-2 text-sm font-semibold"><Check className="h-4 w-4 text-primary" aria-hidden /> {saved} added. <Link href={`/${currentWorkspace?.slug}/tasks`} className="text-primary hover:underline">Open the board</Link></p>
              ) : rows.length === 0 ? (
                <p className="text-[15px] font-semibold">This message does not ask you to do anything.</p>
              ) : (
                <div>
                  <ul className="space-y-2">
                    {rows.map((row, i) => (
                      <li key={i} className={cn('flex gap-3 rounded-2xl bg-card p-4', !row.include && 'opacity-60')}>
                        <input type="checkbox" aria-label={`Include "${row.title}"`} checked={row.include} onChange={(e) => update(i, { include: e.target.checked })} className="mt-3 h-4 w-4 shrink-0 accent-primary" />
                        <div className="min-w-0 flex-1 space-y-2">
                          <Input aria-label="Task title" value={row.title} onChange={(e) => update(i, { title: e.target.value })} className="font-semibold" />
                          {row.detail && <p className="text-sm text-muted-foreground">{row.detail}</p>}
                          <div className="grid gap-2 sm:grid-cols-3">
                            <input type="date" aria-label="Due date" value={row.dueDate ?? ''} onChange={(e) => update(i, { dueDate: e.target.value || null })} className={selectClass} />
                            <select aria-label="Priority" value={row.priority} onChange={(e) => update(i, { priority: e.target.value as TaskPriority })} className={selectClass}>
                              <option value="urgent">Urgent</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
                            </select>
                            <select aria-label="Assignee" value={row.assigneeId ?? ''} onChange={(e) => update(i, { assigneeId: e.target.value || null })} className={selectClass}>
                              <option value="">Unassigned</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                            </select>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <Button onClick={add} loading={saving} disabled={!chosen.length} className="mt-4">Add {chosen.length} to the board</Button>
                </div>
              )}
              {result.replyDraft && (
                <Field label="Your reply" htmlFor="reply">
                  <textarea id="reply" value={reply} onChange={(e) => setReply(e.target.value)} rows={5} className={`${fieldClass} grow text-[15px] leading-relaxed`} />
                  <CopyButton text={reply} label="Copy reply" />
                </Field>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
