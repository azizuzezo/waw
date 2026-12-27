'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, fieldClass, selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api, errorText } from '@/lib/client/api';
import { toLocalInput, whenInText } from '@/lib/client/dates';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { useLocaleTag } from '@/lib/i18n/locale-context';

export interface ReminderDraft {
  id?: string;
  title: string;
  note?: string | null;
  /** ISO moment. */
  at?: string;
  repeat?: 'none' | 'daily' | 'weekly' | 'monthly';
  taskId?: string;
  documentId?: string;
}

/** Quick picks that cover most reminders. Past ones are left out. */
function presets() {
  const now = new Date();
  const at = (days: number, hour: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour);
  const monday = (8 - now.getDay()) % 7 || 7;
  return [
    { label: 'In 1 hour', at: new Date(now.getTime() + 36e5) },
    { label: 'This evening', at: at(0, 19) },
    { label: 'Tomorrow, 9:00', at: at(1, 9) },
    { label: 'Monday, 9:00', at: at(monday, 9) },
  ].filter((p) => p.at.getTime() > now.getTime() + 5 * 60_000);
}

export function ReminderDialog({ draft, onClose, onSaved }: { draft: ReminderDraft | null; onClose: () => void; onSaved?: () => void }) {
  useLocaleTag();
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [at, setAt] = useState('');
  const [repeat, setRepeat] = useState('none');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!draft) return;
    setTitle(draft.title);
    setNote(draft.note ?? '');
    setAt(toLocalInput(draft.at ? new Date(draft.at) : presets().find((p) => p.label.startsWith('Tomorrow'))!.at));
    setRepeat(draft.repeat ?? 'none');
  }, [draft]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    try {
      const moment = new Date(at).toISOString();
      await api('/api/reminders', { workspaceId, id: draft.id, title, note, at: moment, repeat, taskId: draft.taskId, documentId: draft.documentId });
      toast.success(`Reminder set for ${whenInText(moment)}`);
      onSaved?.();
      onClose();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!draft} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle>{draft?.id ? 'Edit reminder' : 'New reminder'}</DialogTitle>
          <DialogDescription>It arrives on WhatsApp or by email, as set in Settings.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <Field label="Remind me to" htmlFor="reminder-title">
            <Input id="reminder-title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} placeholder="Pay the electricity bill" />
          </Field>
          <Field label="When" htmlFor="reminder-at">
            <Input id="reminder-at" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} required />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {presets().map((p) => (
                <button key={p.label} type="button" onClick={() => setAt(toLocalInput(p.at))} className="h-9 rounded-lg bg-secondary px-3 text-[13px] font-semibold text-secondary-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {p.label}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Repeat" htmlFor="reminder-repeat">
            <select id="reminder-repeat" value={repeat} onChange={(e) => setRepeat(e.target.value)} className={selectClass}>
              <option value="none">Once</option><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option>
            </select>
          </Field>
          <Field label="Details" htmlFor="reminder-note" optional>
            <textarea id="reminder-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000} className={fieldClass} />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving} disabled={!title.trim() || !at}>{draft?.id ? 'Save changes' : 'Set reminder'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
