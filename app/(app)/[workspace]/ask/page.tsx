'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ActionCards } from '@/components/assistant/ActionCards';
import { Composer } from '@/components/assistant/Composer';
import { Button } from '@/components/ui/button';
import { RichLines } from '@/components/ui/rich-lines';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import type { AssistantMessage } from '@/lib/assistant/types';
import { api, errorText, timezone } from '@/lib/client/api';
import { createClient } from '@/lib/db/client';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

const EXAMPLES = [
  'Remind me to pay the internet bill on the 28th at 9 in the morning',
  'I have to renew my passport, call mom and buy printer ink this week',
  'What is still open and due before Friday?',
  'When does my lease end, and what do I have to do before that?',
];

export default function AskPage() {
  const db = createClient();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const [messages, setMessages] = useState<AssistantMessage[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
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
    <div className="mx-auto flex h-full max-w-3xl flex-col">
      <header className="flex items-center justify-between gap-4 pb-6">
        <h1 className="text-[1.625rem] font-bold leading-tight">Ask Waw</h1>
        {!!messages?.length && <Button variant="ghost" size="sm" onClick={clear} disabled={busy}>Clear conversation</Button>}
      </header>

      <div ref={log} className="-mx-2 min-h-0 flex-1 space-y-6 overflow-y-auto px-2 pb-6" role="log" aria-label="Conversation" aria-busy={busy}>
        {failed && (
          <div role="alert" className="rounded-xl bg-muted p-5 text-sm">
            Your conversation could not be loaded. <button type="button" onClick={load} className="font-semibold text-primary hover:underline">Try again</button>
          </div>
        )}
        {!messages && !failed && <><Skeleton className="ml-auto h-11 w-2/3 rounded-xl" /><Skeleton className="h-24 w-5/6 rounded-xl" /></>}
        {messages?.length === 0 && !busy && (
          <section className="pt-4">
            <p className="max-w-lg text-lg font-medium leading-relaxed text-foreground">
              Say what is on your mind. Waw knows your tasks, calendar, reminders, notes and documents, and can add to them.
            </p>
            <ul className="mt-6 space-y-1.5">
              {EXAMPLES.map((example) => (
                <li key={example}>
                  <button
                    type="button" onClick={() => send(example)}
                    className="w-full rounded-lg px-3.5 py-3 text-left text-[15px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto"
                  >
                    &quot;{example}&quot;
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {messages?.map((m) => m.role === 'user' ? (
          <div key={m.id} className="ml-auto w-fit max-w-[85%]">
            <p className="whitespace-pre-wrap break-words rounded-xl rounded-br-sm bg-secondary px-4 py-2.5 text-[15px] leading-relaxed">{m.content}</p>
            {m.source === 'whatsapp' && <p className="mt-1 text-right text-xs text-muted-foreground">from WhatsApp</p>}
          </div>
        ) : (
          <div key={m.id}>
            <RichLines text={m.content} />
            <ActionCards actions={m.actions} canUndo={m.id === newest} />
          </div>
        ))}
        {busy && <p className="flex items-center gap-2.5 text-sm text-muted-foreground"><Spinner className="text-primary" /> Working on it</p>}
      </div>

      <div className="pt-2 lg:-mb-5">
        <Composer onSend={send} busy={busy} autoFocus placeholder="Add, plan, remind or ask" />
        <p className="mt-2 text-center text-xs text-muted-foreground">Waw can be wrong. Check dates and amounts that matter.</p>
      </div>
    </div>
  );
}
