'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { ChevronDown, Languages, Square, Volume2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { isLanguage, isSpoken, LANGUAGES, SPOKEN, WRITTEN_ONLY } from '@/lib/ai/languages';
import { api, errorText } from '@/lib/client/api';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

const KEY = 'waw-voice-language';
const plain = (text: string) => text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/^\s*[-*•]\s+/gm, '');

/** A text in English or any of 22 Indian languages: read aloud where there is a voice, shown otherwise. The choice is remembered. */
export function ListenButton({ text, defaultLanguage }: { text: string; defaultLanguage?: string }) {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const [code, setCode] = useState(defaultLanguage && isLanguage(defaultLanguage) ? defaultLanguage : 'en-IN');
  const [state, setState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [said, setSaid] = useState<{ code: string; text: string } | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const run = useRef(0);
  const language = LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];

  useEffect(() => {
    const kept = localStorage.getItem(KEY);
    if (kept) setCode(kept);
    else if (defaultLanguage && isLanguage(defaultLanguage)) setCode(defaultLanguage);
  }, [defaultLanguage]);
  const stop = () => { run.current++; player.current?.pause(); player.current = null; setState('idle'); };
  useEffect(() => () => { run.current++; player.current?.pause(); }, []);

  const play = async (to: string) => {
    stop();
    const mine = run.current;
    setState('loading');
    try {
      const answer = await api<{ audio: string | null; mime: string; text: string }>('/api/speak', { workspaceId, text: plain(text).slice(0, 2500), language: to });
      if (mine !== run.current) return;
      setSaid({ code: to, text: answer.text });
      if (!answer.audio) { setState('idle'); return; }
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
          {state === 'playing' ? <Square aria-hidden /> : isSpoken(code) ? <Volume2 aria-hidden /> : <Languages aria-hidden />} {state === 'playing' ? 'Stop' : code === 'en-IN' ? 'Listen' : `${isSpoken(code) ? 'Listen' : 'Read'} in ${language.name}`}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button type="button" size="sm" variant="outline" className="h-9 rounded-l-none px-2" aria-label="Choose the language"><ChevronDown aria-hidden /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-80 w-52 overflow-y-auto">
            {[['Listen', SPOKEN], ['Read', WRITTEN_ONLY]].map(([title, list]) => (
              <Fragment key={title as string}>
                <DropdownMenuLabel>{title as string}</DropdownMenuLabel>
                {(list as typeof LANGUAGES).map((l) => (
                  <DropdownMenuItem key={l.code} onSelect={() => { setCode(l.code); localStorage.setItem(KEY, l.code); void play(l.code); }}>
                    <span className="flex-1">{l.name}</span><span lang={l.code} className="text-muted-foreground">{l.own}</span>
                  </DropdownMenuItem>
                ))}
              </Fragment>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </span>
      {said && said.code !== 'en-IN' && <p lang={said.code} dir="auto" className="w-full whitespace-pre-line rounded-2xl bg-card p-4 text-[17px] leading-relaxed">{said.text}</p>}
    </>
  );
}
