'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { RichTextEditor, type RichTextValue } from '@/components/editor/RichTextEditor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn, formatRelativeTime } from '@/lib/utils';
import type { Note } from '@/types';

const SAVE_AFTER_MS = 900;

export default function NotesPage() {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const workspaceId = currentWorkspace?.id;
  const wanted = useSearchParams().get('open');
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(wanted);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);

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
    if (!workspaceId || !currentUser) return;
    setCreating(true);
    const { data, error } = await db.from('notes').insert({ workspace_id: workspaceId, title: '', created_by: currentUser.id }).select().single();
    setCreating(false);
    if (error) { toast.error('The note could not be created.'); return; }
    setNotes((prev) => [data as Note, ...(prev ?? [])]);
    setOpenId(data.id);
  };
  const remove = async (id: string) => {
    const { data, error } = await db.from('notes').delete().eq('id', id).select('id');
    if (error || !data?.length) { toast.error('Only the author or an admin can delete this note.'); return; }
    setNotes((prev) => prev?.filter((n) => n.id !== id) ?? null);
    setOpenId(null);
  };

  const q = query.trim().toLowerCase();
  const list = (notes ?? []).filter((n) => !q || `${n.title} ${n.content_text}`.toLowerCase().includes(q));
  const open = notes?.find((n) => n.id === openId) ?? null;

  return (
    <div className="grid h-full grid-cols-1 gap-x-8 lg:grid-cols-[17rem_1fr]">
      <section aria-label="All notes" className={cn('flex min-h-0 flex-col lg:border-r lg:pr-5', open && 'hidden lg:flex')}>
        <div className="flex items-center justify-between pb-4">
          <h1 className="text-[1.625rem] font-bold leading-tight">Notes</h1>
          <Button size="icon" onClick={create} loading={creating} aria-label="New note" title="New note">{!creating && <Plus aria-hidden />}</Button>
        </div>
        <div className="relative pb-3">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden />
          <Input type="search" aria-label="Search notes" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
        </div>
        {failed && !notes && <p role="alert" className="text-sm">Notes could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>}
        {!notes && !failed && <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-lg" />)}</div>}
        {notes && list.length === 0 && <p className="py-3 text-sm text-muted-foreground">{notes.length ? 'No note matches.' : 'Write the first one, or save an answer from Tools or Documents here.'}</p>}
        <ul className="-mx-2 min-h-0 flex-1 space-y-0.5 overflow-y-auto px-0.5">
          {list.map((n) => (
            <li key={n.id}>
              <button
                type="button" onClick={() => setOpenId(n.id)} aria-current={n.id === openId || undefined}
                className={cn('block w-full rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', n.id === openId && 'bg-secondary hover:bg-secondary')}
              >
                <span className="block truncate text-[15px] font-semibold">{n.title || 'Untitled'}</span>
                <span className="block truncate text-[13px] text-muted-foreground">{n.content_text?.trim() || 'Empty'}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {open ? (
        <NoteEditor key={open.id} note={open} onBack={() => setOpenId(null)} onDelete={() => remove(open.id)}
          onSaved={(note) => setNotes((prev) => prev?.map((n) => (n.id === note.id ? { ...n, ...note } : n)) ?? null)} />
      ) : <div className="hidden items-center justify-center text-[15px] text-muted-foreground lg:flex">{notes && 'Pick a note, or start a new one.'}</div>}
    </div>
  );
}

function NoteEditor({ note, onBack, onDelete, onSaved }: { note: Note; onBack: () => void; onDelete: () => void; onSaved: (n: Partial<Note> & { id: string }) => void }) {
  const [title, setTitle] = useState(note.title);
  const [state, setState] = useState<'saved' | 'waiting' | 'saving' | 'failed'>('saved');
  const [confirming, setConfirming] = useState(false);
  const body = useRef<RichTextValue>({ json: note.content, text: note.content_text ?? '' });
  const titleRef = useRef(note.title);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    setState('saving');
    const patch = { title: titleRef.current, content: body.current.json, content_text: body.current.text };
    const { error } = await createClient().from('notes').update(patch).eq('id', note.id);
    setState(error ? 'failed' : timer.current ? 'waiting' : 'saved');
    if (!error) onSaved({ id: note.id, ...patch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note.id]);
  const changed = () => {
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
    <article className="flex min-h-0 min-w-0 flex-col">
      <div className="flex h-10 items-center gap-2 text-[13px] text-muted-foreground">
        <Button variant="ghost" size="sm" className="-ml-3 lg:hidden" onClick={onBack}><ArrowLeft aria-hidden /> All notes</Button>
        <span aria-live="polite">{state === 'failed' ? <button type="button" onClick={save} className="font-semibold text-destructive hover:underline">Not saved. Try again</button> : state === 'saved' ? `Saved, edited ${formatRelativeTime(note.updated_at)}` : 'Saving'}</span>
        <div className="ml-auto flex items-center gap-1">
          {confirming ? (
            <><Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Keep</Button><Button size="sm" variant="destructive" onClick={onDelete}>Delete note</Button></>
          ) : <Button size="icon" variant="ghost" aria-label="Delete note" title="Delete note" onClick={() => setConfirming(true)}><Trash2 aria-hidden /></Button>}
        </div>
      </div>
      <input
        aria-label="Title" value={title} placeholder="Untitled" maxLength={200}
        onChange={(e) => { setTitle(e.target.value); titleRef.current = e.target.value; changed(); }}
        className="mb-3 mt-2 w-full bg-transparent text-2xl font-bold tracking-tight outline-none placeholder:text-muted-foreground focus-visible:outline-none sm:text-3xl"
      />
      <RichTextEditor content={note.content} placeholder="Start writing" onChange={(value) => { if (value.text === body.current.text && JSON.stringify(value.json) === JSON.stringify(body.current.json)) return; body.current = value; changed(); }} className="min-h-[50vh] flex-1 text-[15px]" />
    </article>
  );
}
