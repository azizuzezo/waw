'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Pencil, Plus, Repeat, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ReminderDialog, type ReminderDraft } from '@/components/reminders/ReminderDialog';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/client/api';
import { daysUntil, whenText } from '@/lib/client/dates';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';

interface Row {
  id: string; title: string; note: string | null; remind_at: string; repeat: 'none' | 'daily' | 'weekly' | 'monthly';
  status: 'scheduled' | 'done'; last_sent_at: string | null; last_result: string | null;
}

const REPEAT_TEXT = { none: '', daily: 'every day', weekly: 'every week', monthly: 'every month' };
const dayOf = (iso: string) => new Date(iso).toLocaleDateString('en-CA');

export default function RemindersPage() {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const params = useSearchParams();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<ReminderDraft | null>(() => (params.get('new') === '1' ? { title: '' } : null));
  const [reach, setReach] = useState<{ phone: boolean; email: boolean } | null>(null);
  const workspaceId = currentWorkspace?.id;

  const load = useCallback(async () => {
    if (!workspaceId) return;
    const { data, error } = await db.from('reminders').select('id,title,note,remind_at,repeat,status,last_sent_at,last_result')
      .eq('workspace_id', workspaceId).order('remind_at').limit(300);
    setFailed(!!error);
    if (data) setRows(data as Row[]);
  }, [db, workspaceId]);
  useEffect(() => { void load(); }, [load]);
  useRealtimeRefresh([{ table: 'reminders', filter: `user_id=eq.${currentUser?.id}` }], load, !!currentUser);
  useEffect(() => {
    api<{ settings: { phoneVerified: boolean; whatsappEnabled: boolean; emailEnabled: boolean }; emailAvailable: boolean }>('/api/settings/notifications')
      .then((r) => setReach({ phone: r.settings.phoneVerified && r.settings.whatsappEnabled, email: r.settings.emailEnabled && r.emailAvailable }), () => {});
  }, []);

  const remove = async (row: Row) => {
    setRows((prev) => prev?.filter((r) => r.id !== row.id) ?? null);
    const { error } = await db.from('reminders').delete().eq('id', row.id);
    if (error) { toast.error('The reminder could not be deleted.'); void load(); }
  };

  const coming = rows?.filter((r) => r.status === 'scheduled') ?? [];
  const sent = (rows?.filter((r) => r.last_sent_at) ?? []).sort((a, b) => b.last_sent_at!.localeCompare(a.last_sent_at!)).slice(0, 15);
  const days = [...new Set(coming.map((r) => dayOf(r.remind_at)))];

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Reminders"
        description={reach && (reach.phone ? 'These reach you on WhatsApp.' : reach.email ? 'These reach you by email.' : 'These show up inside Waw only.')}
        actions={<Button onClick={() => setDraft({ title: '' })}><Plus aria-hidden /> New reminder</Button>}
      />
      {reach && !reach.phone && (
        <p className="-mt-2 mb-8 rounded-xl bg-muted px-4 py-3.5 text-sm">
          Want them on WhatsApp? <Link href={`/${currentWorkspace?.slug}/settings?tab=notifications`} className="font-semibold text-primary hover:underline">Add your number</Link>, it takes a minute.
        </p>
      )}

      {failed && !rows && (
        <p role="alert" className="rounded-xl bg-muted p-5 text-sm">Reminders could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>
      )}
      {!rows && !failed && <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>}
      {rows && coming.length === 0 && (
        <EmptyState title="Nothing scheduled" description={'Set one here, or tell Waw "remind me to water the plants every Sunday at 8".'} />
      )}

      {days.map((day) => (
        <section key={day} className="mb-7">
          <h2 className="mb-1 text-sm font-semibold">{daysUntil(day) <= 0 ? <span className="marker">Today</span> : whenText(day, false)}</h2>
          <ul className="divide-y border-y">
            {coming.filter((r) => dayOf(r.remind_at) === day).map((r) => (
              <li key={r.id} className="group flex items-center gap-4 py-3">
                <time dateTime={r.remind_at} className="w-14 shrink-0 text-[15px] font-semibold tabular-nums">
                  {new Date(r.remind_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                </time>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[15px] font-medium">{r.title}</p>
                  {(r.note || r.repeat !== 'none') && (
                    <p className="text-[13px] text-muted-foreground">
                      {r.repeat !== 'none' && <span className="mr-2 inline-flex items-center gap-1"><Repeat className="h-3.5 w-3.5" aria-hidden />{REPEAT_TEXT[r.repeat]}</span>}
                      {r.note}
                    </p>
                  )}
                </div>
                <RowButton label={`Edit ${r.title}`} onClick={() => setDraft({ id: r.id, title: r.title, note: r.note, at: r.remind_at, repeat: r.repeat })}><Pencil className="h-4 w-4" aria-hidden /></RowButton>
                <RowButton label={`Delete ${r.title}`} danger onClick={() => remove(r)}><Trash2 className="h-4 w-4" aria-hidden /></RowButton>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {sent.length > 0 && (
        <details className="mt-10">
          <summary className="w-fit rounded-lg text-sm font-semibold text-muted-foreground hover:text-foreground">Already sent ({sent.length})</summary>
          <ul className="mt-2 divide-y border-y">
            {sent.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-x-4 py-2.5 text-sm">
                <span className="min-w-0 break-words">{r.title}</span>
                <span className="text-muted-foreground">{whenText(r.last_sent_at!)}{r.last_result && `. ${r.last_result}`}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <ReminderDialog draft={draft} onClose={() => setDraft(null)} onSaved={load} />
    </div>
  );
}

function RowButton({ label, danger, onClick, children }: { label: string; danger?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" aria-label={label} onClick={onClick}
      className={cn('-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', danger ? 'hover:text-destructive' : 'hover:text-foreground')}
    >
      {children}
    </button>
  );
}
