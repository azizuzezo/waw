'use client';

import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { useState, useEffect, useRef } from 'react';
import { RichTextEditor, type RichTextValue } from '@/components/editor/RichTextEditor';
import { 
  FileText, Search, Plus, Trash2, Edit3, Globe,
  BookOpen, Sparkles, Loader2, Save
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { notifyWhatsAppUpdate } from '@/lib/client/notify-whatsapp';
import { toast } from 'sonner';
import type { Note } from '@/types';
import { Separator } from '@/components/ui/separator';
import { useT } from '@/lib/i18n/useT';

export default function NotesPage() {
  const t = useT('notes');
  const tc = useT('common');
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);

  // Editor states
  const [editorTitle, setEditorTitle] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  // Latest rich-text value lives in a ref so typing doesn't re-render the page;
  // the editor is remounted per-note via `key`, so it stays in sync on select.
  const editorValueRef = useRef<RichTextValue>({ json: null, text: '' });

  const db = createClient();

  // Fetch all workspace notes
  const loadNotes = async () => {
    if (!currentWorkspace) return;
    try {
      setLoading(true);
      const { data } = await db
        .from('notes')
        .select('*')
        .eq('workspace_id', currentWorkspace.id)
        .order('updated_at', { ascending: false });

      const notesList = (data as Note[]) || [];
      setNotes(notesList);
      if (notesList.length > 0) {
        handleSelectNote(notesList[0]);
      } else {
        setSelectedNote(null);
      }
    } catch (err) {
      console.error('Error loading notes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotes();
  }, [currentWorkspace]);

  // Select note handler
  const handleSelectNote = (note: Note) => {
    setSelectedNote(note);
    setEditorTitle(note.title || 'Untitled');
    editorValueRef.current = {
      json: note.content ?? null,
      text: note.content_text || '',
    };
  };

  // Keep the latest selected note reachable from the realtime callback
  // without re-subscribing on every selection change.
  const selectedNoteRef = useRef<Note | null>(null);
  selectedNoteRef.current = selectedNote;

  // Live-sync notes: a teammate creating/editing/deleting a note updates the
  // list (and the open editor when it isn't mid-save).
  useRealtimeRefresh(
    [{ table: 'notes', filter: `workspace_id=eq.${currentWorkspace?.id}` }],
    async () => {
      if (!currentWorkspace || saving) return;
      const { data } = await db
        .from('notes')
        .select('*')
        .eq('workspace_id', currentWorkspace.id)
        .order('updated_at', { ascending: false });
      const list = (data as Note[]) || [];
      setNotes(list);
      const current = selectedNoteRef.current;
      const updated = current ? list.find((n) => n.id === current.id) : null;
      if (updated && current && updated.updated_at !== current.updated_at) {
        handleSelectNote(updated);
      } else if (!current && list.length > 0) {
        handleSelectNote(list[0]);
      } else if (current && !updated) {
        if (list.length > 0) handleSelectNote(list[0]);
        else setSelectedNote(null);
      }
    },
    !!currentWorkspace?.id,
  );

  // Create note handler
  const handleCreateNote = async () => {
    if (!currentWorkspace || !currentUser) return;
    setCreating(true);
    try {
      const { data, error } = await db
        .from('notes')
        .insert({
          workspace_id: currentWorkspace.id,
          title: 'Untitled Note',
          content_text: '',
          icon: '📝',
          is_public: false,
          created_by: currentUser.id,
        })
        .select()
        .single();

      if (error) throw error;

      toast.success(t('notesCreateSuccess'));
      notifyWhatsAppUpdate({ workspaceId: currentWorkspace.id, event: 'note.created', noteId: data.id });
      setNotes((prev) => [data as Note, ...prev]);
      handleSelectNote(data as Note);
    } catch (err: any) {
      toast.error(tc('errorContactSupport'));
    } finally {
      setCreating(false);
    }
  };

  // Save note details
  const handleSaveNote = async () => {
    if (!selectedNote) return;
    setSaving(true);
    try {
      const { data, error } = await db
        .from('notes')
        .update({
          title: editorTitle,
          content: editorValueRef.current.json,
          content_text: editorValueRef.current.text,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedNote.id)
        .select()
        .single();

      if (error) throw error;

      toast.success(t('notesSaveSuccess'));
      if (currentWorkspace) {
        notifyWhatsAppUpdate({ workspaceId: currentWorkspace.id, event: 'note.updated', noteId: selectedNote.id });
      }
      setNotes((prev) => prev.map((n) => (n.id === selectedNote.id ? (data as Note) : n)));
      setSelectedNote(data as Note);
    } catch (err: any) {
      toast.error(tc('errorContactSupport'));
    } finally {
      setSaving(false);
    }
  };

  // Delete note
  const handleDeleteNote = async (id: string) => {
    setDeletingNoteId(id);
    try {
      const { error } = await db.from('notes').delete().eq('id', id);
      if (error) throw error;

      toast.success(t('notesDeleteSuccess'));
      if (currentWorkspace) {
        notifyWhatsAppUpdate({
          workspaceId: currentWorkspace.id,
          event: 'note.deleted',
          noteId: id,
          detail: notes.find((n) => n.id === id)?.title || undefined,
        });
      }
      const updatedNotes = notes.filter((n) => n.id !== id);
      setNotes(updatedNotes);
      if (selectedNote?.id === id) {
        if (updatedNotes.length > 0) {
          handleSelectNote(updatedNotes[0]);
        } else {
          setSelectedNote(null);
        }
      }
    } catch (err: any) {
      toast.error(tc('errorContactSupport'));
    } finally {
      setDeletingNoteId(null);
    }
  };

  const filteredNotes = notes.filter((n) =>
    (n.title || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-[calc(100vh-8.5rem)] flex border border-border/80 rounded-2xl overflow-hidden bg-card/40 backdrop-blur-sm shadow-md">
      {/* 1. Left Side: Documents list */}
      <div className="w-72 border-r border-border flex flex-col bg-background/40">
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground uppercase tracking-wider">{t('notesListTitle')}</span>
            <Button size="icon-sm" variant="outline-brand" onClick={handleCreateNote} disabled={creating}>
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            </Button>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder={t('notesSearchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-8 text-xs"
            />
          </div>
        </div>

        <Separator />

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loading ? (
            <div className="space-y-2 p-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-10 rounded bg-muted/40 animate-pulse" />
              ))}
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="text-center py-8 text-[11px] text-muted-foreground">
              {t('notesEmptyList')}
            </div>
          ) : (
            filteredNotes.map((note) => (
              <div
                key={note.id}
                onClick={() => handleSelectNote(note)}
                className={`group flex items-center justify-between p-2.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  selectedNote?.id === note.id
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-accent/40 hover:text-foreground'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm shrink-0">{note.icon}</span>
                  <span className="truncate">{note.title || 'Untitled'}</span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteNote(note.id);
                  }}
                  disabled={deletingNoteId === note.id}
                  className={`p-0.5 hover:bg-destructive/10 hover:text-destructive rounded transition-all text-muted-foreground ${
                    deletingNoteId === note.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  {deletingNoteId === note.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 2. Right Side: Note Editor */}
      <div className="flex-1 flex flex-col bg-background/20">
        {selectedNote ? (
          <>
            {/* Action Header */}
            <div className="h-14 border-b border-border px-6 flex items-center justify-between bg-card/30">
              <span className="text-[10px] text-muted-foreground font-semibold flex items-center gap-1">
                <Globe className="h-3.5 w-3.5 text-muted-foreground/60" /> {t('notesInternalLabel')}
              </span>
              <Button size="sm" onClick={handleSaveNote} disabled={saving} className="gap-1.5 h-8">
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{t('notesSaveButton')}</span>
              </Button>
            </div>

            {/* Editing canvas */}
            <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-4">
              <input
                type="text"
                value={editorTitle}
                onChange={(e) => setEditorTitle(e.target.value)}
                placeholder={t('notesTitlePlaceholder')}
                className="w-full bg-transparent border-0 text-2xl font-display font-semibold tracking-tight focus:outline-none focus:ring-0 text-foreground placeholder:text-muted-foreground/40"
              />
              <RichTextEditor
                key={selectedNote.id}
                content={selectedNote.content ?? null}
                placeholder={t('notesEditorPlaceholder')}
                onChange={(value) => { editorValueRef.current = value; }}
                className="min-h-[calc(100%-80px)]"
              />
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
            <BookOpen className="h-10 w-10 text-muted-foreground/60 mb-3" />
            <h3 className="font-bold text-foreground text-sm">{t('notesEmptyStateTitle')}</h3>
            <p className="text-xs text-muted-foreground mt-2 max-w-xs leading-relaxed">
              {t('notesEmptyStateDesc')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
