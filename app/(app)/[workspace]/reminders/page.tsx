'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Pencil, Plus, Repeat, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ReminderDialog, type ReminderDraft } from '@/components/reminders/ReminderDialog';
import { Block } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/client/api';
import { daysUntil, whenInText, whenText } from '@/lib/client/dates';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { currentLocaleTag } from '@/lib/i18n/runtime';
import { cn } from '@/lib/utils';
import { useLocaleTag } from '@/lib/i18n/locale-context';

interface Row {
  id: string; title: string; note: string | null; remind_at: string; repeat: 'none' | 'daily' | 'weekly' | 'monthly';
  status: 'scheduled' | 'done'; last_sent_at: string | null; last_result: string | null;
}

const REPEAT_TEXT = { none: '', daily: 'every day', weekly: 'every week', monthly: 'every month' };
const dayOf = (iso: string) => new Date(iso).toLocaleDateString('en-CA');

export default function RemindersPage() {
  useLocaleTag();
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

  const next = coming[0];
  const time = (iso: string) => new Date(iso).toLocaleTimeString(currentLocaleTag(), { hour: '2-digit', minute: '2-digit' });
  const edit = (r: Row) => setDraft({ id: r.id, title: r.title, note: r.note, at: r.remind_at, repeat: r.repeat });

  return (
    <div className="pb-3">
      <PageHeader title="Reminders" actions={<Button size="lg" onClick={() => setDraft({ title: '' })}><Plus aria-hidden /> New reminder</Button>} />
      {failed && !rows && (
        <p role="alert" className="rounded-3xl bg-muted p-6">Reminders could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button></p>
      )}
      <div className="grid grid-cols-1 items-start gap-3 sm:gap-4 lg:grid-cols-[1fr_1.35fr]">
        <div className="grid gap-3 sm:gap-4 lg:sticky lg:top-0">
          <Block tone="sun" order={0} aria-labelledby="next" className="flex min-h-72 flex-col lg:min-h-[24rem]">
            <h2 id="next" className="text-base font-semibold tracking-normal">{next ? `Next, ${whenInText(next.remind_at, false)}` : 'Next'}</h2>
            {!rows && !failed && <Skeleton className="mt-6 h-32" />}
            {next && (
              <>
                <p className="display mt-4 text-[5.5rem] tabular-nums tracking-[-0.07em] sm:text-[8rem] lg:text-[7rem] xl:text-[8.5rem]">{time(next.remind_at)}</p>
                <p className="mt-auto break-words pt-6 text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.035em]">{next.title}</p>
                {next.note && <p className="mt-1.5 text-[17px] text-muted-foreground">{next.note}</p>}
              </>
            )}
            {rows && !next && (
              <>
                <p className="display mt-auto text-5xl">Nothing to remember.</p>
                <p className="mt-4 max-w-sm text-[17px] leading-snug">Set one here, or tell Waw &quot;remind me to water the plants every Sunday at 8&quot;.</p>
              </>
            )}
          </Block>
          {reach && (
            <Block tone={reach.phone ? 'mint' : 'ink'} order={1} as="div" className="flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-sm text-xl font-semibold leading-tight tracking-[-0.03em]">{reach.phone ? 'These reach you on WhatsApp.' : reach.email ? 'These reach you by email.' : 'These show up inside Waw only.'}</p>
              {!reach.phone && <Button asChild size="lg"><Link href={`/${currentWorkspace?.slug}/settings?tab=notifications`}>Get them on WhatsApp</Link></Button>}
            </Block>
          )}
        </div>

        <div className="space-y-3 sm:space-y-4">
          {!rows && !failed && [0, 1].map((i) => <Skeleton key={i} className="h-40 rounded-4xl" />)}
          {days.map((day, i) => (
            <Block key={day} tone="fog" order={i + 1} aria-label={whenText(day, false)}>
              <h2 className="text-2xl font-semibold tracking-[-0.035em]">{daysUntil(day) <= 0 ? <span className="marker">Today</span> : whenText(day, false)}</h2>
              <ul className="mt-2 divide-y divide-border">
                {coming.filter((r) => dayOf(r.remind_at) === day).map((r) => (
                  <li key={r.id} className="flex items-center gap-4 py-3">
                    <time dateTime={r.remind_at} className="w-[4.5rem] shrink-0 text-2xl font-semibold tabular-nums tracking-[-0.045em]">{time(r.remind_at)}</time>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[17px] font-semibold leading-tight">{r.title}</p>
                      {(r.note || r.repeat !== 'none') && (
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {r.repeat !== 'none' && <span className="mr-2 inline-flex items-center gap-1"><Repeat className="h-3.5 w-3.5" aria-hidden />{REPEAT_TEXT[r.repeat]}</span>}
                          {r.note}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0">
                      <RowButton label={`Edit ${r.title}`} onClick={() => edit(r)}><Pencil className="h-[18px] w-[18px]" aria-hidden /></RowButton>
                      <RowButton label={`Delete ${r.title}`} danger onClick={() => remove(r)}><Trash2 className="h-[18px] w-[18px]" aria-hidden /></RowButton>
                    </div>
                  </li>
                ))}
              </ul>
            </Block>
          ))}
          {sent.length > 0 && (
            <details className="rounded-3xl border-2 border-border p-5 sm:rounded-4xl sm:px-7">
              <summary className="rounded-lg text-lg font-semibold tracking-[-0.02em]">Already sent, {sent.length}</summary>
              <ul className="mt-3 divide-y">
                {sent.map((r) => (
                  <li key={r.id} className="flex flex-wrap justify-between gap-x-4 py-2.5 text-[15px]">
                    <span className="min-w-0 break-words font-medium">{r.title}</span>
                    <span className="text-muted-foreground">{whenText(r.last_sent_at!)}{r.last_result && `. ${r.last_result}`}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
      <ReminderDialog draft={draft} onClose={() => setDraft(null)} onSaved={load} />
    </div>
  );
}

function RowButton({ label, danger, onClick, children }: { label: string; danger?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" aria-label={label} onClick={onClick}
      className={cn('flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', danger ? 'hover:text-destructive' : 'hover:text-foreground')}
    >
      {children}
    </button>
  );
}
