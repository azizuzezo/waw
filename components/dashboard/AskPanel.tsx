'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ActionCards } from '@/components/assistant/ActionCards';
import { Composer } from '@/components/assistant/Composer';
import { VoiceMode } from '@/components/assistant/VoiceMode';
import { Block } from '@/components/ui/block';
import { RichLines } from '@/components/ui/rich-lines';
import { Spinner } from '@/components/ui/spinner';
import type { AssistantMessage } from '@/lib/assistant/types';
import { api, errorText, timezone } from '@/lib/client/api';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

const SAY = ['Remind me about the bill tomorrow at 9', 'What is due before Friday?', 'Plan my weekend'];

/** A short conversation with Waw on the Today page. The whole of it is in Ask. */
export function AskPanel({ onChanged }: { onChanged: () => void }) {
  const workspace = useWorkspaceStore((s) => s.currentWorkspace);
  const [talk, setTalk] = useState<{ you: string; answer: AssistantMessage | null }[]>([]);
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [talk]);

  const send = async (you: string) => {
    if (busy) return false;
    setBusy(true);
    setTalk((t) => [...t, { you, answer: null }]);
    try {
      const answer = await api<AssistantMessage>('/api/assistant', { workspaceId: workspace?.id, text: you, timezone: timezone() });
      setTalk((t) => [...t.slice(0, -1), { you, answer }]);
      onChanged();
      return true;
    } catch (error) {
      setTalk((t) => t.slice(0, -1));
      toast.error(errorText(error));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Block tone="fog" order={2} aria-labelledby="ask" className="flex h-[21.75rem] flex-col p-5 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="ask" className="text-[17px] font-semibold">Ask Waw</h2>
        <Link href={`/${workspace?.slug}/ask`} className="rounded-lg text-[13px] text-muted-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{talk.length ? 'Open the conversation' : 'Open Ask'}</Link>
      </div>
      <div ref={log} role="log" aria-label="Conversation" className="-mx-1 my-3 min-h-0 flex-1 overflow-y-auto px-1">
        {/* mt-auto keeps short talks at the bottom without cutting off long ones. */}
        <div className="flex min-h-full flex-col gap-2">
          <span className="mt-auto" />
          {talk.length === 0 && SAY.map((text) => (
            <button key={text} type="button" onClick={() => send(text)} className="w-fit max-w-full rounded-[1.125rem] rounded-bl-md bg-card px-4 py-2.5 text-left text-[15px] leading-snug transition-colors hover:bg-foreground hover:text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{text}</button>
          ))}
          {talk.map((t, i) => (
            <div key={i} className="flex flex-col gap-2">
              <p className="ml-auto w-fit max-w-[86%] whitespace-pre-wrap break-words rounded-[1.125rem] rounded-br-md bg-[#10213F] px-4 py-2.5 text-[15px] leading-snug text-white">{t.you}</p>
              {t.answer ? <div className="max-w-[94%]"><div className="w-fit rounded-[1.125rem] rounded-bl-md bg-card px-4 py-2.5"><RichLines text={t.answer.content} className="leading-snug" /></div><ActionCards actions={t.answer.actions} canUndo={i === talk.length - 1} /></div>
                : <p className="flex w-fit items-center gap-2 rounded-[1.125rem] rounded-bl-md bg-card px-4 py-2.5 text-[15px] text-muted-foreground"><Spinner /> Working on it</p>}
            </div>
          ))}
        </div>
      </div>
      <Composer onSend={send} busy={busy} onVoice={() => setVoice(true)} placeholder="What needs doing?" />
      <VoiceMode open={voice} onClose={() => { setVoice(false); onChanged(); }} />
    </Block>
  );
}
