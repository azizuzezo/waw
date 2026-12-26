'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioLines } from 'lucide-react';
import { toast } from 'sonner';
import { ActionCards } from '@/components/assistant/ActionCards';
import { VoiceMode } from '@/components/assistant/VoiceMode';
import { TalkButton } from '@/components/assistant/TalkButton';
import { Composer } from '@/components/assistant/Composer';
import { toneClass, type Tone } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { RichLines } from '@/components/ui/rich-lines';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import type { AssistantMessage } from '@/lib/assistant/types';
import { api, errorText, timezone } from '@/lib/client/api';
import { createClient } from '@/lib/db/client';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';

const EXAMPLES: [Tone, string][] = [
  ['blue', 'Remind me to pay the internet bill on the 28th at 9 in the morning'],
  ['sun', 'I have to renew my passport, call mom and buy printer ink this week'],
  ['coral', 'What is still open and due before Friday?'],
  ['mint', 'When does my lease end, and what do I have to do before that?'],
];

export default function AskPage() {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const [messages, setMessages] = useState<AssistantMessage[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const workspaceId = currentWorkspace?.id;
  const newest = messages?.at(-1)?.id;

  const load = useCallback(async () => {
    if (!workspaceId) return;
    setFailed(false);
    const { data, error } = await db.from('chat_messages').select('id,role,content,actions,source,created_at')
      .eq('workspace_id', workspaceId).order('id', { ascending: false }).limit(60);
    if (error) setFailed(true);
    else setMessages((data as unknown as AssistantMessage[]).reverse());
  }, [db, workspaceId]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [newest, busy]);

  const send = async (text: string) => {
    if (!workspaceId) return false;
    const draft: AssistantMessage = { id: -1, role: 'user', content: text, actions: [], source: 'app', created_at: new Date().toISOString() };
    setMessages((m) => [...(m ?? []), draft]);
    setBusy(true);
    try {
      const answer = await api<AssistantMessage>('/api/assistant', { workspaceId, text, timezone: timezone() });
      setMessages((m) => [...(m ?? []).map((x) => (x === draft ? { ...x, id: answer.id - 0.5 } : x)), answer]);
      return true;
    } catch (error) {
      setMessages((m) => (m ?? []).filter((x) => x !== draft));
      toast.error(errorText(error));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (!workspaceId || !currentUser) return;
    const { error } = await db.from('chat_messages').delete().eq('workspace_id', workspaceId).eq('user_id', currentUser.id);
    if (error) toast.error('The conversation could not be cleared.');
    else setMessages([]);
  };

  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col">
      <header className="flex items-end justify-between gap-4 pb-5">
        <h1 className="display text-[2.25rem] sm:text-[2.875rem]">Ask Waw</h1>
        <div className="flex flex-wrap items-center justify-end gap-2"><TalkButton onSave={send} /><Button onClick={() => setVoice(true)}><AudioLines aria-hidden /> Talk with Waw</Button>{!!messages?.length && <Button variant="ghost" size="sm" onClick={clear} disabled={busy}>Clear conversation</Button>}</div>
      </header>

      <div ref={log} className="-mx-2 min-h-0 flex-1 space-y-4 overflow-y-auto px-2 pb-6 pt-1" role="log" aria-label="Conversation" aria-busy={busy}>
        {failed && (
          <div role="alert" className="rounded-3xl bg-muted p-5 text-sm">
            Your conversation could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button>
          </div>
        )}
        {!messages && !failed && <><Skeleton className="ml-auto h-11 w-2/3 rounded-xl" /><Skeleton className="h-24 w-5/6 rounded-xl" /></>}
        {messages?.length === 0 && !busy && (
          <section>
            <p className="max-w-xl text-xl leading-snug text-muted-foreground">
              Say what is on your mind. Waw knows your tasks, calendar, reminders, notes and documents, and can add to them.
            </p>
            <ul className="mt-7 grid gap-3 sm:grid-cols-2">
              {EXAMPLES.map(([tone, example], i) => (
                <li key={example} className="rise" style={{ '--i': i } as React.CSSProperties}>
                  <button
                    type="button" onClick={() => send(example)}
                    className={cn('flex h-full min-h-32 w-full items-end rounded-3xl p-5 text-left text-xl font-semibold leading-tight tracking-[-0.03em] transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-44 sm:p-6 sm:text-2xl', toneClass(tone))}
                  >
                    {example}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {messages?.map((m) => m.role === 'user' ? (
          <div key={m.id} className="ml-auto w-fit max-w-[85%]">
            <p className="whitespace-pre-wrap break-words tone-ink rounded-3xl rounded-br-lg px-5 py-3 text-[17px] leading-snug">{m.content}</p>
            {m.source === 'whatsapp' && <p className="mt-1 text-right text-xs text-muted-foreground">from WhatsApp</p>}
          </div>
        ) : (
          <div key={m.id} className="tone-fog max-w-[92%] rounded-3xl rounded-bl-lg px-5 py-4">
            <RichLines text={m.content} />
            <ActionCards actions={m.actions} canUndo={m.id === newest} />
          </div>
        ))}
        {busy && <p className="flex items-center gap-2.5 text-sm text-muted-foreground"><Spinner className="text-primary" /> Working on it</p>}
      </div>

      <div className="pt-2 lg:-mb-5">
        <Composer onSend={send} busy={busy} onVoice={() => setVoice(true)} autoFocus placeholder="Add, plan, remind or ask" />
        <p className="mt-2 text-center text-xs text-muted-foreground">Waw can be wrong. Check dates and amounts that matter.</p>
      </div>
      <VoiceMode open={voice} onClose={() => { setVoice(false); void load(); }} />
    </div>
  );
}
