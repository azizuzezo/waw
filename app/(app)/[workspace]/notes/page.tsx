'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Ban, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DeleteRequestDialog } from '@/components/common/DeleteRequestDialog';
import { RichTextEditor, type RichTextValue } from '@/components/editor/RichTextEditor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useWorkspaceRole } from '@/lib/hooks/useWorkspaceRole';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn, formatRelativeTime } from '@/lib/utils';
import type { Note } from '@/types';

const SAVE_AFTER_MS = 900;

export default function NotesPage() {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const { canEdit, isAdmin } = useWorkspaceRole();
  const workspaceId = currentWorkspace?.id;
  const wanted = useSearchParams().get('open');
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(wanted);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showCancelled, setShowCancelled] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const { data, error } = await db.from('notes').select('*').eq('workspace_id', workspaceId).order('updated_at', { ascending: false }).limit(300);
    setFailed(!!error);
    if (data) setNotes(data as Note[]);
  }, [db, workspaceId]);
  useEffect(() => { void load(); }, [load]);
  useRealtimeRefresh([{ table: 'notes', filter: `workspace_id=eq.${workspaceId}` }], load, !!workspaceId);

  // On a wide screen something is always open; a phone starts with the list.
  useEffect(() => {
    if (!openId && notes?.length && window.innerWidth >= 1024) setOpenId(notes[0].id);
  }, [notes, openId]);

  const create = async () => {
    if (!workspaceId || !currentUser || !canEdit) return;
    setCreating(true);
    const { data, error } = await db.from('notes').insert({ workspace_id: workspaceId, title: '', created_by: currentUser.id }).select().single();
    setCreating(false);
    if (error) { toast.error('The note could not be created.'); return; }
    setNotes((prev) => [data as Note, ...(prev ?? [])]);
    setOpenId(data.id);
  };
  const setCancelled = async (id: string, cancelled: boolean) => {
    if (!canEdit) return;
    const patch = { cancelled_at: cancelled ? new Date().toISOString() : null };
    const { data, error } = await db.from('notes').update(patch).eq('id', id).select('id');
    if (error || !data?.length) { toast.error('The note could not be changed.'); return; }
    setNotes((prev) => prev?.map((n) => (n.id === id ? { ...n, ...patch } : n)) ?? null);
    toast.success(cancelled ? 'Note cancelled. You can restore it from Show cancelled.' : 'Note restored.');
  };

  const q = query.trim().toLowerCase();
  const list = (notes ?? []).filter((n) => (showCancelled || !n.cancelled_at) && (!q || `${n.title} ${n.content_text}`.toLowerCase().includes(q)));
  const open = notes?.find((n) => n.id === openId) ?? null;

  return (
    <div className="grid h-full grid-cols-1 gap-x-4 lg:grid-cols-[21rem_1fr]">
      <section aria-label="All notes" className={cn('flex min-h-0 flex-col', open && 'hidden lg:flex')}>
        <div className="flex items-center justify-between pb-5">
          <h1 className="display text-[2.25rem] sm:text-[2.875rem]">Notes</h1>
          {canEdit && <Button size="icon" className="h-13 w-13 [&_svg]:size-6" onClick={create} loading={creating} aria-label="New note" title="New note">{!creating && <Plus aria-hidden />}</Button>}
        </div>
        <div className="relative pb-3">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" aria-hidden />
          <Input type="search" aria-label="Search notes" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-10" />
        </div>
        <label className="mb-2 flex w-fit items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" className="h-4 w-4 accent-primary" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} /> Show cancelled
        </label>
        {failed && !notes && <p role="alert" className="text-sm">Notes could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>}
        {!notes && !failed && <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-lg" />)}</div>}
        {notes && list.length === 0 && <p className="py-3 text-sm text-muted-foreground">{notes.length ? 'No note matches.' : canEdit ? 'Write the first one, or save an answer from Tools or Documents here.' : 'Nothing has been added yet.'}</p>}
        <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto p-0.5">
          {list.map((n) => (
            <li key={n.id}>
              <button
                type="button" onClick={() => setOpenId(n.id)} aria-current={n.id === openId || undefined}
                className={cn('block w-full rounded-2xl bg-muted px-4 py-3.5 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', n.id === openId && 'tone-sun hover:bg-[#FFC44D]', n.cancelled_at && 'opacity-60')}
              >
                <span className="block truncate text-[17px] font-semibold leading-snug tracking-[-0.02em]">{n.title || 'Untitled'}{n.cancelled_at && <span className="ml-2 text-xs font-semibold uppercase tracking-wide text-destructive">Cancelled</span>}</span>
                <span className="block truncate text-sm text-muted-foreground">{n.content_text?.trim() || 'Empty'}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {open ? (
        <NoteEditor key={open.id} note={open} canEdit={canEdit} isAdmin={isAdmin} onBack={() => setOpenId(null)}
          onCancel={() => setCancelled(open.id, true)} onRestore={() => setCancelled(open.id, false)} onAskDelete={() => setDeleteOpen(true)}
          onSaved={(note) => setNotes((prev) => prev?.map((n) => (n.id === note.id ? { ...n, ...note } : n)) ?? null)} />
      ) : <div className="tone-fog hidden items-end rounded-4xl p-8 text-3xl font-semibold tracking-[-0.035em] lg:flex">{notes && 'Pick a note, or start a new one.'}</div>}

      {open && workspaceId && canEdit && (
        <DeleteRequestDialog
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          workspaceId={workspaceId}
          resourceType="note"
          resourceId={open.id}
          resourceTitle={open.title || 'Untitled'}
          isAdmin={isAdmin}
          onDone={() => { if (isAdmin) { setNotes((prev) => prev?.filter((n) => n.id !== open.id) ?? null); setOpenId(null); } }}
        />
      )}
    </div>
  );
}

function NoteEditor({ note, canEdit, isAdmin, onBack, onCancel, onRestore, onAskDelete, onSaved }: {
  note: Note; canEdit: boolean; isAdmin: boolean; onBack: () => void; onCancel: () => void; onRestore: () => void; onAskDelete: () => void; onSaved: (n: Partial<Note> & { id: string }) => void;
}) {
  const [title, setTitle] = useState(note.title);
  const [state, setState] = useState<'saved' | 'waiting' | 'saving' | 'failed'>('saved');
  const [confirming, setConfirming] = useState(false);
  const body = useRef<RichTextValue>({ json: note.content, text: note.content_text ?? '' });
  const titleRef = useRef(note.title);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (!canEdit) return;
    setState('saving');
    const patch = { title: titleRef.current, content: body.current.json, content_text: body.current.text };
    const { error } = await createClient().from('notes').update(patch).eq('id', note.id);
    setState(error ? 'failed' : timer.current ? 'waiting' : 'saved');
    if (!error) onSaved({ id: note.id, ...patch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note.id, canEdit]);
  const changed = () => {
    if (!canEdit) return;
    setState('waiting');
    clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_AFTER_MS);
  };
  // Leaving the note or the page saves what is still waiting.
  useEffect(() => {
    const flush = () => { if (timer.current) void save(); };
    window.addEventListener('pagehide', flush);
    return () => { window.removeEventListener('pagehide', flush); flush(); };
  }, [save]);

  return (
    <article className="tone-fog flex min-h-0 min-w-0 flex-col rounded-3xl p-4 sm:rounded-4xl sm:p-7">
      <div className="flex h-10 items-center gap-2 text-[13px] text-muted-foreground">
        <Button variant="ghost" size="sm" className="-ml-3 lg:hidden" onClick={onBack}><ArrowLeft aria-hidden /> All notes</Button>
        <span aria-live="polite">{note.cancelled_at ? 'Cancelled' : state === 'failed' ? <button type="button" onClick={save} className="font-semibold text-destructive hover:underline">Not saved. Try again</button> : state === 'saved' ? `Saved, edited ${formatRelativeTime(note.updated_at)}` : 'Saving'}</span>
        <div className="ml-auto flex items-center gap-1">
          {canEdit && (note.cancelled_at
            ? <Button size="sm" variant="outline" onClick={onRestore}><RotateCcw aria-hidden /> Restore note</Button>
            : <Button size="sm" variant="ghost" onClick={onCancel}><Ban aria-hidden /> Cancel note</Button>)}
          {canEdit && (confirming ? (
            <><Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Keep</Button><Button size="sm" variant="destructive" onClick={onAskDelete}>{isAdmin ? 'Delete note' : 'Ask to delete'}</Button></>
          ) : <Button size="icon" variant="ghost" aria-label={isAdmin ? 'Delete note' : 'Ask an admin to delete note'} title={isAdmin ? 'Delete note' : 'Ask an admin to delete'} onClick={() => setConfirming(true)}><Trash2 aria-hidden /></Button>)}
        </div>
      </div>
      <input
        aria-label="Title" value={title} placeholder="Untitled" maxLength={200} disabled={!canEdit}
        onChange={(e) => { setTitle(e.target.value); titleRef.current = e.target.value; changed(); }}
        className="display mb-5 mt-3 w-full bg-transparent pb-1 text-3xl outline-none placeholder:text-muted-foreground focus-visible:outline-none sm:text-5xl"
      />
      <RichTextEditor content={note.content} placeholder="Start writing" editable={canEdit} onChange={(value) => { if (value.text === body.current.text && JSON.stringify(value.json) === JSON.stringify(body.current.json)) return; body.current = value; changed(); }} className="min-h-[50vh] flex-1 text-[17px]" />
    </article>
  );
}
