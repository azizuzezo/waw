'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api, errorText, timezone } from '@/lib/client/api';
import { targetText, type Habit } from '@/lib/habits';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

/** Starts a habit, or edits the one it is given. */
export function HabitDialog({ draft, onClose, onSaved }: { draft: Habit | 'new' | null; onClose: () => void; onSaved: () => void }) {
  return (
    <Dialog open={!!draft} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle>{draft === 'new' ? 'New habit' : 'Edit habit'}</DialogTitle>
          <DialogDescription>Only you can see your habits.</DialogDescription>
        </DialogHeader>
        {draft && <Form key={draft === 'new' ? 'new' : draft.id} habit={draft === 'new' ? null : draft} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function Form({ habit, onClose, onSaved }: { habit: Habit | null; onClose: () => void; onSaved: () => void }) {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const [title, setTitle] = useState(habit?.title ?? '');
  const [perWeek, setPerWeek] = useState(habit?.per_week ?? 7);
  const [small, setSmall] = useState(habit?.small ?? '');
  const [time, setTime] = useState(habit?.reminder_time ?? '');
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/habits', { workspaceId, id: habit?.id, title, perWeek, small, reminderTime: time || null, timezone: timezone() });
      onSaved();
      onClose();
    } catch (error) {
      toast.error(errorText(error));
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} className="space-y-4">
      <Field label="What do you want to keep doing?" htmlFor="habit-title"><Input id="habit-title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} autoFocus placeholder="Read 10 pages" /></Field>
      <Field label="How often" htmlFor="habit-often">
        <select id="habit-often" value={perWeek} onChange={(e) => setPerWeek(Number(e.target.value))} className={selectClass}>{[7, 6, 5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{targetText(n)}</option>)}</select>
      </Field>
      <Field label="The five-minute version" htmlFor="habit-small" optional hint="For bad days. Waw suggests it after you have missed a few.">
        <Input id="habit-small" value={small} onChange={(e) => setSmall(e.target.value)} maxLength={200} placeholder="Read one page" />
      </Field>
      <Field label="Remind me at" htmlFor="habit-time" optional hint="On WhatsApp or by email, only on days it is not done yet.">
        <Input id="habit-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" loading={busy} disabled={!title.trim()}>{habit ? 'Save changes' : 'Start habit'}</Button>
      </div>
    </form>
  );
}
