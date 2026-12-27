'use client';

import { useEffect, useState } from 'react';
import { Ban, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DeleteRequestDialog } from '@/components/common/DeleteRequestDialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, fieldClass, selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/client/api';
import { toLocalInput, whenText } from '@/lib/client/dates';
import { COLORS } from '@/lib/colors';
import { createClient } from '@/lib/db/client';
import { useWorkspaceRole } from '@/lib/hooks/useWorkspaceRole';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';
import type { CalendarEvent, EventRecurrence } from '@/types';
import { useLocaleTag } from '@/lib/i18n/locale-context';

export interface EventMember { user_id: string; profile: { full_name: string | null; email: string } | null }

const REMIND = [['', 'No reminder'], ['0', 'When it starts'], ['10', '10 minutes before'], ['30', '30 minutes before'], ['60', '1 hour before'], ['1440', '1 day before']];

export function EventDialog({ open, event, day, members, onClose, onSaved }: {
  open: boolean; event: CalendarEvent | null; day: Date | null; members: EventMember[]; onClose: () => void; onSaved: () => void;
}) {
  useLocaleTag();
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const { canEdit, isAdmin } = useWorkspaceRole();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLORS.Blue);
  const [recurrence, setRecurrence] = useState<EventRecurrence>('none');
  const [until, setUntil] = useState('');
  const [remind, setRemind] = useState('');
  const [reminderId, setReminderId] = useState<string | null>(null);
  const [invited, setInvited] = useState<string[]>([]);
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);

  useEffect(() => {
    if (!open) return;
    let from = new Date(Math.ceil(Date.now() / 36e5) * 36e5);
    if (day) { from = new Date(day); if (!from.getHours()) from.setHours(9, 0, 0, 0); }
    if (event) from = new Date(event.start_at);
    setTitle(event?.title ?? '');
    setStart(toLocalInput(from));
    setEnd(toLocalInput(event ? new Date(event.end_at) : new Date(from.getTime() + 36e5)));
    setAllDay(event?.all_day ?? false);
    setLocation(event?.location ?? '');
    setDescription(event?.description ?? '');
    setColor(event?.color ?? COLORS.Blue);
    setRecurrence(event?.recurrence ?? 'none');
    setUntil(event?.recurrence_until ?? '');
    setInvited(event?.attendees?.map((a) => a.user_id) ?? []);
    setRemind('');
    setReminderId(null);
    if (event) {
      db.from('reminders').select('id,remind_at').eq('event_id', event.id).eq('status', 'scheduled').limit(1).then(({ data }) => {
        if (!data?.[0]) return;
        setReminderId(data[0].id);
        const minutes = ((+new Date(event.start_at) - +new Date(data[0].remind_at)) / 60_000) % 1440;
        setRemind(String(REMIND.find(([v]) => v !== '' && Number(v) % 1440 === (minutes + 1440) % 1440)?.[0] ?? '0'));
      });
    }
  }, [open, event, day, db]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspace || !currentUser || !canEdit) return;
    const from = new Date(allDay ? `${start.slice(0, 10)}T00:00` : start);
    const to = new Date(allDay ? `${end.slice(0, 10)}T23:59` : end);
    if (to <= from) { toast.error('The event has to end after it starts.'); return; }
    setBusy('save');
    try {
      const row = {
        workspace_id: currentWorkspace.id, title: title.trim(), description: description.trim() || null, location: location.trim() || null, color,
        start_at: from.toISOString(), end_at: to.toISOString(), all_day: allDay, recurrence, recurrence_until: recurrence !== 'none' && until ? until : null,
      };
      const { data, error } = event
        ? await db.from('events').update(row).eq('id', event.id).select('id').single()
        : await db.from('events').insert({ ...row, created_by: currentUser.id }).select('id').single();
      if (error) throw error;

      const before = event?.attendees?.map((a) => a.user_id) ?? [];
      const gone = before.filter((id) => !invited.includes(id));
      const added = invited.filter((id) => !before.includes(id));
      if (gone.length) await db.from('event_attendees').delete().eq('event_id', data.id).in('user_id', gone);
      if (added.length) {
        await db.from('event_attendees').insert(added.map((user_id) => ({ event_id: data.id, user_id, status: 'invited' })));
        await db.from('notifications').insert(added.map((user_id) => ({
          user_id, type: 'mention', title: `Invitation: ${row.title}`, body: whenText(row.start_at, !allDay),
          link: `/${currentWorkspace.slug}/calendar`, actor_id: currentUser.id, workspace_id: currentWorkspace.id,
        })));
      }

      if (remind === '') {
        if (reminderId) await db.from('reminders').delete().eq('id', reminderId);
      } else {
        const at = new Date((allDay ? from.getTime() + 9 * 36e5 : from.getTime()) - Number(remind) * 60_000);
        if (at.getTime() < Date.now() && recurrence === 'none') toast.info('The event is saved. Its reminder time has already passed.');
        else {
          // A repeating event that began in the past gets its next reminder.
          while (at.getTime() < Date.now()) {
            if (recurrence === 'monthly') at.setMonth(at.getMonth() + 1);
            else at.setDate(at.getDate() + (recurrence === 'weekly' ? 7 : 1));
          }
          await api('/api/reminders', {
            workspaceId: currentWorkspace.id, id: reminderId ?? undefined, title: row.title, note: row.location, at: at.toISOString(), repeat: recurrence, eventId: data.id,
          });
        }
      }
      onSaved();
      onClose();
    } catch {
      toast.error('The event could not be saved.');
    } finally {
      setBusy(null);
    }
  };

  const cancelEvent = async () => {
    if (!event || !canEdit) return;
    setBusy('delete');
    const { error } = await db.from('events').update({ cancelled_at: new Date().toISOString() }).eq('id', event.id);
    setBusy(null);
    if (error) { toast.error('The event could not be cancelled.'); return; }
    toast.success('Event cancelled. You can restore it from Show cancelled.');
    onSaved();
    onClose();
  };
  const restoreEvent = async () => {
    if (!event || !canEdit) return;
    setBusy('delete');
    const { error } = await db.from('events').update({ cancelled_at: null }).eq('id', event.id);
    setBusy(null);
    if (error) { toast.error('The event could not be restored.'); return; }
    toast.success('Event restored.');
    onSaved();
    onClose();
  };

  const others = members.filter((m) => m.profile && m.user_id !== currentUser?.id);
  const time = (value: string) => (allDay ? value.slice(0, 10) : value);
  const setTime = (set: (v: string) => void, old: string) => (e: React.ChangeEvent<HTMLInputElement>) => set(allDay ? `${e.target.value}T${old.slice(11)}` : e.target.value);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle>{event ? 'Edit event' : 'New event'}</DialogTitle>
          <DialogDescription>Everyone in {currentWorkspace?.name} can see it.</DialogDescription>
        </DialogHeader>
        {event?.cancelled_at && (
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-destructive">
            This event is cancelled.
            {canEdit && <Button type="button" size="sm" variant="outline" className="h-9" onClick={restoreEvent} loading={busy === 'delete'}><RotateCcw aria-hidden /> Restore event</Button>}
          </p>
        )}
        <form onSubmit={save} className="space-y-4">
          <Field label="Title" htmlFor="event-title"><Input id="event-title" value={title} disabled={!canEdit} onChange={(e) => setTitle(e.target.value)} required maxLength={200} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Starts" htmlFor="event-start"><Input id="event-start" type={allDay ? 'date' : 'datetime-local'} value={time(start)} disabled={!canEdit} onChange={setTime(setStart, start)} required /></Field>
            <Field label="Ends" htmlFor="event-end"><Input id="event-end" type={allDay ? 'date' : 'datetime-local'} value={time(end)} disabled={!canEdit} onChange={setTime(setEnd, end)} required /></Field>
          </div>
          <label className="flex w-fit items-center gap-2.5 text-sm font-medium"><input type="checkbox" checked={allDay} disabled={!canEdit} onChange={(e) => setAllDay(e.target.checked)} className="h-4 w-4 accent-primary" /> All day</label>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Remind me" htmlFor="event-remind">
              <select id="event-remind" value={remind} disabled={!canEdit} onChange={(e) => setRemind(e.target.value)} className={selectClass}>{REMIND.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </Field>
            <Field label="Repeat" htmlFor="event-repeat">
              <select id="event-repeat" value={recurrence} disabled={!canEdit} onChange={(e) => setRecurrence(e.target.value as EventRecurrence)} className={selectClass}>
                <option value="none">Does not repeat</option><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option>
              </select>
            </Field>
          </div>
          {recurrence !== 'none' && <Field label="Repeat until" htmlFor="event-until" optional><Input id="event-until" type="date" value={until} disabled={!canEdit} onChange={(e) => setUntil(e.target.value)} /></Field>}
          <Field label="Place or link" htmlFor="event-place" optional><Input id="event-place" value={location} disabled={!canEdit} onChange={(e) => setLocation(e.target.value)} maxLength={300} /></Field>
          <Field label="Notes" htmlFor="event-notes" optional><textarea id="event-notes" value={description} disabled={!canEdit} onChange={(e) => setDescription(e.target.value)} rows={2} className={fieldClass} /></Field>
          {others.length > 0 && (
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">Invite</legend>
              <div className="max-h-36 overflow-y-auto rounded-xl border px-3.5 py-1">
                {others.map((m) => (
                  <label key={m.user_id} className="flex min-h-10 items-center gap-2.5 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-primary" checked={invited.includes(m.user_id)} disabled={!canEdit} onChange={(e) => setInvited((p) => (e.target.checked ? [...p, m.user_id] : p.filter((x) => x !== m.user_id)))} />
                    {m.profile!.full_name || m.profile!.email}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">Color</legend>
            <div className="flex gap-1">
              {Object.entries(COLORS).map(([name, value]) => (
                <label key={value} title={name} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                  <input type="radio" name="color" className="sr-only" checked={color === value} disabled={!canEdit} onChange={() => setColor(value)} aria-label={name} />
                  <span className={cn('h-8 w-8 rounded-[10px]', color === value && 'ring-2 ring-foreground ring-offset-2 ring-offset-popover')} style={{ background: value }} />
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex items-center justify-end gap-2 border-t pt-4">
            {event && canEdit && !event.cancelled_at && <Button type="button" variant="ghost" className="mr-auto" onClick={cancelEvent} loading={busy === 'delete'} disabled={!!busy}><Ban aria-hidden /> Cancel event</Button>}
            {event && canEdit && <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setDeleteOpen(true)} disabled={!!busy}><Trash2 aria-hidden /> {isAdmin ? 'Delete' : 'Ask to delete'}</Button>}
            <Button type="button" variant="ghost" onClick={onClose} disabled={!!busy}>Close</Button>
            {canEdit && <Button type="submit" loading={busy === 'save'} disabled={!title.trim() || !!busy}>{event ? 'Save changes' : 'Add event'}</Button>}
          </div>
        </form>
        {event && currentWorkspace && canEdit && (
          <DeleteRequestDialog
            open={deleteOpen}
            onClose={() => setDeleteOpen(false)}
            workspaceId={currentWorkspace.id}
            resourceType="event"
            resourceId={event.id}
            resourceTitle={event.title}
            isAdmin={isAdmin}
            onDone={() => { onSaved(); onClose(); }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
