'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Square, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { SPOKEN } from '@/lib/ai/languages';
import { api, errorText } from '@/lib/client/api';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

const KEY = 'waw-voice-language';
const plain = (text: string) => text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/^\s*[-*•]\s+/gm, '');

/** Reads a text aloud, in English or one of ten Indian languages. The choice is remembered. */
export function ListenButton({ text }: { text: string }) {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const [code, setCode] = useState('en-IN');
  const [state, setState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [said, setSaid] = useState<{ code: string; text: string } | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const run = useRef(0);
  const language = SPOKEN.find((l) => l.code === code) ?? SPOKEN[0];

  useEffect(() => { const kept = localStorage.getItem(KEY); if (kept) setCode(kept); }, []);
  const stop = () => { run.current++; player.current?.pause(); player.current = null; setState('idle'); };
  useEffect(() => () => { run.current++; player.current?.pause(); }, []);

  const play = async (to: string) => {
    stop();
    const mine = run.current;
    setState('loading');
    try {
      const answer = await api<{ audio: string; mime: string; text: string }>('/api/speak', { workspaceId, text: plain(text).slice(0, 2500), language: to });
      if (mine !== run.current) return;
      setSaid({ code: to, text: answer.text });
      const el = new Audio(`data:${answer.mime};base64,${answer.audio}`);
      player.current = el;
      el.onended = () => { if (mine === run.current) stop(); };
      await el.play();
      setState('playing');
    } catch (error) {
      if (mine !== run.current) return;
      stop();
      toast.error(errorText(error));
    }
  };

  return (
    <>
      <span className="inline-flex">
        <Button type="button" size="sm" variant="outline" className="h-9 rounded-r-none border-r-0" loading={state === 'loading'} onClick={() => (state === 'playing' ? stop() : play(code))}>
          {state === 'playing' ? <Square aria-hidden /> : <Volume2 aria-hidden />} {state === 'playing' ? 'Stop' : code === 'en-IN' ? 'Listen' : `Listen in ${language.name}`}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button type="button" size="sm" variant="outline" className="h-9 rounded-l-none px-2" aria-label="Choose the language to listen in"><ChevronDown aria-hidden /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-80 w-52 overflow-y-auto">
            {SPOKEN.map((l) => (
              <DropdownMenuItem key={l.code} onSelect={() => { setCode(l.code); localStorage.setItem(KEY, l.code); void play(l.code); }}>
                <span className="flex-1">{l.name}</span><span lang={l.code} className="text-muted-foreground">{l.own}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </span>
      {said && said.code !== 'en-IN' && <p lang={said.code} className="w-full whitespace-pre-line rounded-2xl bg-card p-4 text-[17px] leading-relaxed">{said.text}</p>}
    </>
  );
}
