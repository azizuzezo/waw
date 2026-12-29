'use client';

import { useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff } from 'lucide-react';
import { toast } from 'sonner';
import type { ConversationAgent } from '@sarvam/voice-agents-sdk/browser';
import { Button } from '@/components/ui/button';
import { api, ApiError, errorText, timezone } from '@/lib/client/api';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';

interface Line { who: 'you' | 'waw'; text: string }
interface CallSetup { org: string; workspace: string; app: string; user: string; variables: Record<string, string> }

const MAX_CALL_MS = 5 * 60_000;

/** A spoken conversation with Waw. What was agreed goes to the assistant afterwards, which does the saving. */
export function TalkButton({ onSave }: { onSave: (text: string) => Promise<boolean> }) {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const [enabled, setEnabled] = useState(false);
  const [state, setState] = useState<'idle' | 'calling' | 'live' | 'ended'>('idle');
  const [lines, setLines] = useState<Line[]>([]);
  const [saving, setSaving] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const agent = useRef<ConversationAgent | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    api<{ enabled: boolean }>(`/api/voice-agent?workspaceId=${workspaceId}`).then((r) => setEnabled(r.enabled), () => {});
  }, [workspaceId]);
  useEffect(() => () => { void agent.current?.stop(); }, []);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [lines]);
  useEffect(() => {
    if (state !== 'live') return;
    const timer = setTimeout(() => void agent.current?.stop(), MAX_CALL_MS);
    return () => clearTimeout(timer);
  }, [state]);

  const call = async () => {
    setState('calling');
    setLines([]);
    try {
      const [sdk, setup] = await Promise.all([
        import('@sarvam/voice-agents-sdk/browser'),
        api<CallSetup>(`/api/voice-agent?call=1&workspaceId=${workspaceId}&timezone=${encodeURIComponent(timezone())}`),
      ]);
      const talk = new sdk.ConversationAgent({
        apiKey: '', // the key stays on the server, which signs the call
        baseUrl: `${window.location.origin}/api/voice-agent/`,
        config: {
          org_id: setup.org, workspace_id: setup.workspace, app_id: setup.app,
          user_identifier: setup.user, user_identifier_type: 'custom', interaction_type: sdk.InteractionType.CALL,
          input_sample_rate: 16000, output_sample_rate: 16000, agent_variables: setup.variables,
        },
        audioInterface: new sdk.BrowserAudioInterface(),
        // The browser build of the SDK leaves out the Role values, so compare the text.
        transcriptCallback: async (m) => {
          const line: Line = { who: String(m.role) === 'user' ? 'you' : 'waw', text: (m.content ?? '').replace(/<\w+>[,.]?/g, '').replace(/\s+/g, ' ').trim() };
          if (!line.text) return;
          // While someone keeps talking, each message repeats what came before and adds to it.
          setLines((l) => {
            const older = l.findLastIndex((x) => x.who === line.who);
            const grows = line.who === 'you' && older >= 0 && line.text.startsWith(l[older].text.replace(/[.,!?]+$/, ''));
            return [...(grows ? l.filter((_, i) => i !== older) : l), line];
          });
        },
        endCallback: async () => { agent.current = null; setState('ended'); },
      });
      agent.current = talk;
      await talk.start();
      if (!(await talk.waitForConnect(12))) { await talk.stop(); throw new ApiError('call_failed'); }
      setState('live');
    } catch (error) {
      agent.current = null;
      setState('idle');
      console.error(error);
      toast.error(error instanceof ApiError ? errorText(error) : 'The call could not start. Allow the microphone and try again.');
    }
  };

  if (!enabled) return null;
  if (state === 'idle') return <Button variant="outline" onClick={call}><Phone aria-hidden /> Call Waw</Button>;
  return (
    <div role="dialog" aria-label="Call with Waw" className="tone-blue fixed inset-x-3 bottom-3 z-50 flex max-h-[80dvh] flex-col rounded-4xl p-6 shadow-2xl sm:left-auto sm:w-[26rem]">
      <p className="display text-3xl">{state === 'calling' ? 'Calling Waw' : state === 'live' ? 'Waw is listening' : 'Call ended'}</p>
      <p className="mt-1 text-[15px] text-muted-foreground">{state === 'ended' ? 'Nothing is saved until you say so.' : 'Speak in English or an Indian language.'}</p>
      <div ref={log} role="log" aria-label="What was said" className="my-4 min-h-24 flex-1 space-y-2 overflow-y-auto">
        {state === 'live' && !lines.length && <p className="text-[15px] text-muted-foreground">Say what you have been putting off.</p>}
        {lines.map((l, i) => <p key={i} className={cn('w-fit max-w-[88%] rounded-2xl px-4 py-2 text-[15px] leading-snug', l.who === 'you' ? 'ml-auto bg-white text-[#10213F]' : 'bg-secondary')}>{l.text}</p>)}
      </div>
      {state === 'ended' ? (
        <div className="flex flex-wrap gap-2">
          {lines.some((l) => l.who === 'you') && (
            <Button loading={saving} onClick={async () => {
              setSaving(true);
              const said = lines.map((l) => `${l.who === 'you' ? 'Me' : 'Waw'}: ${l.text}`).join('\n').slice(0, 7000);
              const ok = await onSave(`We just talked on a call. Apply what I agreed to, including adding, editing, finishing or deleting tasks and reminders:\n${said}`);
              setSaving(false);
              if (ok) setState('idle');
            }}>Add what we agreed</Button>
          )}
          <Button variant="secondary" onClick={() => setState('idle')}>Close</Button>
        </div>
      ) : <Button variant="destructive" size="lg" disabled={state === 'calling'} onClick={() => void agent.current?.stop()}><PhoneOff aria-hidden /> Hang up</Button>}
    </div>
  );
}
