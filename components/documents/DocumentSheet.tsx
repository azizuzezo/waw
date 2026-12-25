'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AlarmClock, Ban, Check, Download, ExternalLink, ListChecks, NotebookPen, RotateCcw, Square, Trash2, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { DeleteRequestDialog } from '@/components/common/DeleteRequestDialog';
import { ReminderDialog, type ReminderDraft } from '@/components/reminders/ReminderDialog';
import { CopyButton } from '@/components/tools/ToolOutput';
import { Button } from '@/components/ui/button';
import { selectClass } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { RichLines } from '@/components/ui/rich-lines';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { api, errorText, today } from '@/lib/client/api';
import { daysUntil, money, whenInText, whenText } from '@/lib/client/dates';
import { download, saveNote, toCsv } from '@/lib/client/save';
import { createClient } from '@/lib/db/client';
import { DOCUMENT_CATEGORIES, SPEND_CATEGORIES, type DocumentCategory, type DocumentDate, type DocumentRow } from '@/lib/documents/types';
import { useWorkspaceRole } from '@/lib/hooks/useWorkspaceRole';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';

/** 09:00 some days before the date, or in an hour if that has passed. */
function remindAt(d: DocumentDate) {
  const at = new Date(`${d.date}T09:00:00`);
  at.setDate(at.getDate() - d.remind_days_before);
  return (at.getTime() > Date.now() ? at : new Date(Date.now() + 36e5)).toISOString();
}

export function DocumentSheet({ doc, onClose, onChange, onDeleted }: {
  doc: DocumentRow | null; onClose: () => void; onChange: (doc: DocumentRow) => void; onDeleted: (id: string) => void;
}) {
  return (
    <Sheet open={!!doc} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto p-0 sm:max-w-xl">
        {doc && <Body key={doc.id} doc={doc} onChange={onChange} onDeleted={onDeleted} />}
      </SheetContent>
    </Sheet>
  );
}

function Body({ doc, onChange, onDeleted }: { doc: DocumentRow; onChange: (doc: DocumentRow) => void; onDeleted: (id: string) => void }) {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const { canEdit, isAdmin } = useWorkspaceRole();
  const mine = doc.created_by === currentUser?.id && canEdit;
  const [text, setText] = useState<string | null>(null);
  const [reminded, setReminded] = useState<string[]>([]);
  const [draft, setDraft] = useState<ReminderDraft | null>(null);
  const [question, setQuestion] = useState('');
  const [answers, setAnswers] = useState<{ question: string; answer: string }[]>([]);
  const [asking, setAsking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const base = `/${currentWorkspace?.slug}`;

  useEffect(() => () => { audioRef.current?.pause(); }, []);

  const listen = async () => {
    if (speaking) {
      audioRef.current?.pause();
      audioRef.current = null;
      setSpeaking(false);
      return;
    }
    if (!currentWorkspace) return;
    setSpeaking(true);
    try {
      const { audio, mime } = await api<{ audio: string; mime: string }>('/api/speak', {
        workspaceId: currentWorkspace.id,
        text: `${doc.title}. ${doc.summary ?? ''}`.slice(0, 2500),
      });
      const el = new Audio(`data:${mime};base64,${audio}`);
      audioRef.current = el;
      el.onended = () => { audioRef.current = null; setSpeaking(false); };
      el.onerror = () => { audioRef.current = null; setSpeaking(false); toast.error('That could not be read aloud.'); };
      await el.play();
    } catch (error) {
      setSpeaking(false);
      toast.error(errorText(error));
    }
  };

  useEffect(() => {
    db.from('documents').select('body').eq('id', doc.id).maybeSingle().then(({ data }) => setText(data?.body ?? ''));
    db.from('reminders').select('title').eq('document_id', doc.id).eq('status', 'scheduled')
      .then(({ data }) => setReminded((data ?? []).map((r) => r.title)));
  }, [db, doc.id, draft]);

  const save = async (patch: Partial<DocumentRow>) => {
    onChange({ ...doc, ...patch });
    const { error } = await db.from('documents').update(patch).eq('id', doc.id);
    if (error) { onChange(doc); toast.error('That change could not be saved.'); }
  };
  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || asking) return;
    setAsking(true);
    try {
      const { answer } = await api<{ answer: string }>(`/api/documents/${doc.id}/ask`, { question: q });
      setAnswers((prev) => [...prev, { question: q, answer }]);
      setQuestion('');
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setAsking(false);
    }
  };
  const cancelDoc = async () => {
    try {
      await api(`/api/documents/${doc.id}/file`, undefined, 'DELETE');
      onChange({ ...doc, cancelled_at: new Date().toISOString() });
      toast.success('Document cancelled. You can restore it from Show cancelled.');
    } catch (error) {
      toast.error(errorText(error));
    }
  };
  const restoreDoc = async () => {
    const { error } = await db.from('documents').update({ cancelled_at: null }).eq('id', doc.id);
    if (error) { toast.error('The document could not be restored.'); return; }
    onChange({ ...doc, cancelled_at: null });
    toast.success('Document restored.');
  };

  const reminderTitle = (d: DocumentDate) => `${doc.title}: ${d.label}`.slice(0, 200);
  const upcoming = doc.dates.filter((d) => daysUntil(d.date) >= 0);

  return (
    <div className="space-y-8 px-5 pb-10 sm:px-7">
      <header className={cn('-mx-5 px-5 pb-7 pr-16 pt-6 sm:-mx-7 sm:px-7', upcoming.some((d) => daysUntil(d.date) <= 7) && !doc.spent_on ? 'tone-coral' : doc.category === 'receipt' || doc.spent_on ? 'tone-mint' : 'tone-fog')}>
        <p className="font-semibold">{DOCUMENT_CATEGORIES[doc.category].name}, added {whenInText(doc.created_at, false)}</p>
        <SheetTitle className="mt-3 break-words text-3xl font-semibold leading-[1.08] tracking-[-0.04em]">{doc.title}</SheetTitle>
        {doc.amount && <p className="display mt-4 text-5xl tabular-nums">{money(Number(doc.amount), doc.currency)}</p>}
        <SheetDescription className="mt-4 text-[17px] leading-snug text-foreground">{doc.summary}</SheetDescription>
        {doc.cancelled_at && (
          <p className="mt-4 flex flex-wrap items-center gap-2 text-sm font-semibold text-destructive">
            Cancelled.
            {canEdit && <Button size="sm" variant="outline" className="h-9" onClick={restoreDoc}><RotateCcw aria-hidden /> Restore document</Button>}
          </p>
        )}
        {doc.category === 'bill' && mine && (doc.spent_on
          ? <p className="mt-4 flex items-center gap-2 font-semibold"><Check className="h-5 w-5" aria-hidden /> Paid {whenInText(doc.spent_on, false)} <button type="button" onClick={() => save({ spent_on: null })} className="font-semibold text-muted-foreground hover:underline">Undo</button></p>
          : <Button className="mt-5" size="lg" onClick={() => save({ spent_on: today() })}><Check aria-hidden /> Mark as paid</Button>)}
      </header>

      {upcoming.length > 0 && (
        <section>
          <h3 className="text-xl font-semibold tracking-[-0.03em]">Dates to remember</h3>
          <ul className="mt-2 divide-y">
            {upcoming.map((d, i) => {
              const days = daysUntil(d.date);
              return (
                <li key={i} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[17px] font-semibold">{days <= 3 ? <span className="marker">{d.label}</span> : d.label}</p>
                    <p className="text-[13px] text-muted-foreground">{whenText(d.date, false)}{days > 1 && `, in ${days} days`}</p>
                  </div>
                  {reminded.includes(reminderTitle(d)) ? <span className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground"><AlarmClock className="h-4 w-4" aria-hidden /> Reminder set</span> : (
                    <Button size="sm" variant="outline" className="h-9" onClick={() => setDraft({ title: reminderTitle(d), at: remindAt(d), documentId: doc.id })}><AlarmClock aria-hidden /> Remind me</Button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {doc.facts.length > 0 && (
        <section>
          <h3 className="text-xl font-semibold tracking-[-0.03em]">Details</h3>
          <dl className="mt-2 grid grid-cols-[minmax(6rem,auto)_1fr] gap-x-5 gap-y-2 text-[15px]">
            {doc.facts.map((f, i) => <div key={i} className="contents"><dt className="text-muted-foreground">{f.label}</dt><dd className="select-all break-words font-medium">{f.value}</dd></div>)}
          </dl>
        </section>
      )}

      <section>
        <h3 className="text-xl font-semibold tracking-[-0.03em]">Ask about this document</h3>
        {answers.map((a, i) => <div key={i} className="mt-3 rounded-2xl bg-muted p-4"><p className="text-sm font-semibold">{a.question}</p><RichLines text={a.answer} className="mt-1.5" /></div>)}
        <form onSubmit={ask} className="mt-2.5 flex gap-2">
          <Input aria-label="Question" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={1000} placeholder={doc.category === 'contract' ? 'Can I end this early?' : 'What do I have to do with this?'} />
          <Button type="submit" loading={asking} disabled={!question.trim()}>Ask</Button>
        </form>
      </section>

      <section>
        <h3 className="text-xl font-semibold tracking-[-0.03em]">Use it</h3>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" className="h-9" onClick={listen}>{speaking ? <Square aria-hidden /> : <Volume2 aria-hidden />} {speaking ? 'Stop' : 'Listen'}</Button>
          {canEdit && <Button asChild size="sm" variant="outline" className="h-9"><Link href={`${base}/tools/message?document=${doc.id}`}><ListChecks aria-hidden /> Turn into tasks</Link></Button>}
          {canEdit && <Button size="sm" variant="outline" className="h-9" disabled={!text} onClick={async () => {
            try {
              await saveNote({ workspaceId: currentWorkspace!.id, userId: currentUser!.id }, doc.title, text!);
              toast.success('Saved to your notes');
            } catch { toast.error('The note could not be saved.'); }
          }}><NotebookPen aria-hidden /> Save as note</Button>}
          {doc.tables.map((rows, i) => (
            <Button key={i} size="sm" variant="outline" className="h-9" onClick={() => download(`${doc.title}${doc.tables.length > 1 ? ` ${i + 1}` : ''}.csv`, toCsv(rows), 'text/csv')}>
              <Download aria-hidden /> Table {doc.tables.length > 1 && `${i + 1} `}to CSV
            </Button>
          ))}
          <Button asChild size="sm" variant="outline" className="h-9"><a href={`/api/documents/${doc.id}/file`} target="_blank" rel="noreferrer"><ExternalLink aria-hidden /> Original file</a></Button>
        </div>
      </section>

      {text && (
        <details className="group">
          <summary className="w-fit rounded text-xl font-semibold tracking-[-0.03em]">Text on the document</summary>
          <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-2xl bg-muted p-4 font-sans text-sm leading-relaxed">{text}</pre>
          <div className="mt-2"><CopyButton text={text} label="Copy text" /></div>
        </details>
      )}

      {mine && (
        <section className="space-y-4 border-t pt-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-semibold">Kind
              <select value={doc.category} onChange={(e) => save({ category: e.target.value as DocumentCategory })} className={`${selectClass} font-normal`}>
                {Object.entries(DOCUMENT_CATEGORIES).map(([key, c]) => <option key={key} value={key}>{c.name}</option>)}
              </select>
            </label>
            {doc.amount && (
              <label className="space-y-1.5 text-sm font-semibold">Spending group
                <select value={doc.spend_category ?? 'other'} onChange={(e) => save({ spend_category: e.target.value as DocumentRow['spend_category'] })} className={`${selectClass} font-normal`}>
                  {Object.entries(SPEND_CATEGORIES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                </select>
              </label>
            )}
          </div>
          <div className="flex items-center justify-between gap-4">
            <label htmlFor="share" className="text-sm"><span className="font-semibold">Share with {currentWorkspace?.name}</span><span className="block text-muted-foreground">{doc.shared ? 'Everyone in this workspace can open it.' : 'Only you can see it.'}</span></label>
            <Switch id="share" checked={doc.shared} onCheckedChange={(shared) => save({ shared })} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!doc.cancelled_at && <Button size="sm" variant="ghost" className="-ml-3" onClick={cancelDoc}><Ban aria-hidden /> Cancel document</Button>}
            {confirming ? (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold">{isAdmin ? 'Delete the document and its reminders?' : 'Ask an admin to delete this document?'}</span>
                <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Keep it</Button>
                <Button size="sm" variant="destructive" onClick={() => { setConfirming(false); setDeleteOpen(true); }}>{isAdmin ? 'Delete' : 'Ask to delete'}</Button>
              </div>
            ) : <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirming(true)}><Trash2 aria-hidden /> {isAdmin ? 'Delete document' : 'Ask to delete'}</Button>}
          </div>
        </section>
      )}
      {currentWorkspace && canEdit && (
        <DeleteRequestDialog
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          workspaceId={currentWorkspace.id}
          resourceType="document"
          resourceId={doc.id}
          resourceTitle={doc.title}
          isAdmin={isAdmin}
          onDone={() => { if (isAdmin) onDeleted(doc.id); }}
        />
      )}
      <ReminderDialog draft={draft} onClose={() => setDraft(null)} />
    </div>
  );
}
