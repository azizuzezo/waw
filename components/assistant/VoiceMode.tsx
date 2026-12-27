'use client';

import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Mic, MicOff, X } from 'lucide-react';
import { ActionCards } from '@/components/assistant/ActionCards';
import { WMark } from '@/components/ui/block';
import type { AssistantMessage } from '@/lib/assistant/types';
import { ApiError, errorText } from '@/lib/client/api';
import { VoiceLoop, type VoiceState } from '@/lib/client/voice-loop';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { useLocale } from '@/lib/i18n/locale-context';
import { cn } from '@/lib/utils';
import './voice.css';

const LABEL: Record<VoiceState, string> = {
  starting: 'One moment', listening: 'I am listening', thinking: 'Working on it', speaking: 'Tap to interrupt', paused: 'Tap to talk',
};

/** Talk with Waw, hands free. It hears, does what is asked, answers aloud and listens again. */
export function VoiceMode({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={(e) => e.preventDefault()} className="voice-mode tone-ink fixed inset-0 z-50 overflow-y-auto data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:duration-300">
          <Dialog.Title className="sr-only">Talk with Waw</Dialog.Title>
          <Talk />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Talk() {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const { locale } = useLocale();
  const [state, setState] = useState<VoiceState>('starting');
  const [said, setSaid] = useState('');
  const [answer, setAnswer] = useState<AssistantMessage | null>(null);
  const [error, setError] = useState('');
  const orb = useRef<HTMLButtonElement>(null);
  const loop = useRef<VoiceLoop | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    let shown = 0;
    const voice = loop.current = new VoiceLoop(workspaceId, {
      onState: (next) => { setState(next); if (next === 'listening') setError(''); },
      onSaid: (text) => { setSaid(text); setAnswer(null); },
      onAnswer: setAnswer,
      onError: (cause) => setError(errorText(cause)),
      onLevel: (level) => { shown += (level - shown) * (level > shown ? 0.45 : 0.14); orb.current?.style.setProperty('--level', shown.toFixed(3)); },
    });
    voice.start().catch((cause) => {
      if (loop.current !== voice) return;
      setState('paused');
      setError(cause instanceof ApiError ? errorText(cause) : 'Allow the microphone in your browser, then tap to talk.');
    });
    return () => { loop.current = null; voice.close(); };
  }, [workspaceId]);

  const tap = () => {
    const voice = loop.current;
    if (!voice) return;
    if (state === 'listening') voice.pause();
    else if (state === 'paused' && error.startsWith('Allow')) voice.start().catch(() => { setState('paused'); });
    else if (state !== 'starting') voice.listen();
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col items-center px-5 pb-10 pt-5 text-center sm:px-8">
      <div className="flex w-full items-center justify-between">
        <WMark className="w-11" />
        <Dialog.Close aria-label="Close" className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><X className="h-5 w-5" aria-hidden /></Dialog.Close>
      </div>

      <button ref={orb} type="button" onClick={tap} data-state={state} aria-label={state === 'listening' ? 'Stop listening' : state === 'speaking' || state === 'thinking' ? 'Interrupt and talk' : 'Talk'} className="voice-orb my-auto shrink-0">
        <span aria-hidden /><span aria-hidden /><span aria-hidden /><b aria-hidden />
      </button>

      <div className="flex min-h-[17rem] w-full flex-col items-center justify-start">
        <p role="status" className="flex items-center gap-2 text-[15px] font-semibold text-muted-foreground">{state === 'paused' ? <MicOff className="h-4 w-4" aria-hidden /> : <Mic className="h-4 w-4" aria-hidden />}{LABEL[state]}</p>
        {error && <p role="alert" className="mt-4 text-lg">{error}</p>}
        {locale === 'id' && <p className="mt-2 max-w-md text-sm text-muted-foreground">Voice understands English and Indian languages. For Indonesian, type in Ask Waw.</p>}
        {!said && !error && <p className="display mt-4 max-w-xl text-3xl sm:text-4xl">What have you been putting off?</p>}
        {said && <p dir="auto" className="mt-4 max-w-xl text-lg text-muted-foreground">{said}</p>}
        <div aria-live="polite" className="flex w-full flex-col items-center">
          {answer && <p dir="auto" className={cn('mt-3 max-w-2xl font-semibold leading-snug tracking-[-0.02em]', answer.content.length > 160 ? 'text-xl' : 'text-2xl sm:text-3xl')}>{answer.content}</p>}
          {answer && <div className="mt-3 w-full max-w-md text-left"><ActionCards key={answer.id} actions={answer.actions} canUndo /></div>}
        </div>
      </div>
    </div>
  );
}
