'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BuiltWithSarvam } from '@/components/brand/BuiltWithSarvam';
import { FlagMaker } from './FlagMaker';
import { Hear, Read, Speak, Split, Weigh } from './Stops';
import { useClimb } from './store';

/** Only in the browser: the server never loads three.js. */
export const Mountain = dynamic(() => import('./ClimbCanvas'), { ssr: false });

const CTA = 'inline-flex h-14 items-center justify-center whitespace-nowrap rounded-full px-7 text-lg font-semibold transition-transform active:scale-[0.98]';

function Hero() {
  const { task, set, blow } = useClimb();
  const [planted, setPlanted] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const plant = (e: React.FormEvent) => {
    e.preventDefault();
    const words = task.trim();
    if (!words) return;
    setPlanted(words);
    (document.activeElement as HTMLElement | null)?.blur();
    set({ flag: 'waw', word: '', focus: true });
    blow();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => set({ focus: false }), 3600);
  };

  return (
    <section data-stop="0" className="relative z-[2] mx-auto flex min-h-[calc(100svh-5rem)] w-full max-w-[92rem] flex-col px-5 pt-4 sm:px-8 sm:pt-[min(2rem,2.2svh)]">
      <h1 data-i18n="The thing you keep putting off, done today." className="display rise text-balance text-[clamp(2.7rem,5.9vw,5.9rem)] lg:text-[clamp(2.7rem,min(5.9vw,9.2svh),5.9rem)] leading-[1] tracking-[-0.05em] sm:[&_span]:block"><span>The thing you keep</span> <span>putting off,</span> <span>done today.</span></h1>
      <div className="rise mt-6 max-w-[34rem] sm:mt-[min(2rem,2.4svh)]" style={{ '--i': 2 } as React.CSSProperties}>
        <form onSubmit={plant}>
          <label htmlFor="putting-off" className="text-lg font-semibold sm:text-xl">What is it, for you?</label>
          <div className="mt-2.5 flex items-center gap-2 rounded-full bg-card p-1.5 pl-6 text-card-foreground has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ring">
            <input
              id="putting-off" value={task} maxLength={48} autoComplete="off" enterKeyHint="go" placeholder="Call the plumber"
              onChange={(e) => { setPlanted(''); set({ task: e.target.value, word: '', flag: 'waw' }); }}
              onFocus={() => { clearTimeout(timer.current); set({ focus: true }); }}
              onBlur={() => { if (!planted) set({ focus: false }); }}
              className="h-12 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted-foreground"
            />
            <button type="submit" disabled={!task.trim()} className="h-12 shrink-0 rounded-full bg-mark px-5 font-semibold text-mark-foreground transition-transform active:scale-[0.98]">Raise the flag</button>
          </div>
        </form>
        <p role="status" className="mt-3 min-h-[3.2em] max-w-md leading-snug lg:max-w-[21.5rem] sm:text-[17px]">
          {planted ? `It is on the flag now. The way up starts with five minutes, and Waw walks it with you.` : 'It goes on the flag at the top. Waw gets you there in small steps, with a reminder on WhatsApp.'}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link href={planted ? `/try?task=${encodeURIComponent(planted)}` : '/try'} className={`${CTA} bg-foreground text-background`}>{planted ? 'Get it done' : 'Open Waw'}</Link>
          <span className="font-medium">Free, no sign-in</span>
        </div>
        <BuiltWithSarvam className="mt-5 text-base text-foreground" />
      </div>
      <a href="#climb" className="mt-auto inline-flex h-14 items-center gap-2 self-center font-semibold max-lg:hidden"><ArrowDown aria-hidden className="h-5 w-5" />Walk up the mountain</a>
    </section>
  );
}

const WORDMARK = 'url(/sarvam-wordmark.svg) left center / contain no-repeat';

function Stop({ n, product, title, text, right = false, children }: { n: number; product?: string; title: string; text: string; right?: boolean; children: React.ReactNode }) {
  return (
    <li className="mx-auto flex min-h-[165svh] w-full max-w-[92rem] items-center px-4 max-lg:items-end max-lg:pb-[14svh] sm:px-8">
      <article data-stop={n} data-card className={cn('climb-card w-full max-w-[36rem] rounded-4xl p-5 max-lg:mx-auto sm:p-8', right && 'lg:ml-auto')}>
        {product && (
          <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold leading-none">
            <span role="img" aria-label="Sarvam" className="h-[18px] w-[114px] bg-foreground" style={{ mask: WORDMARK, WebkitMask: WORDMARK }} />
            <span className="text-primary">{product}</span>
          </p>
        )}
        <h2 className="display text-[2rem] sm:text-[2.6rem]">{title}</h2>
        <p className="mt-3 text-[17px] leading-relaxed text-muted-foreground">{text}</p>
        <div className="mt-6 min-w-0">{children}</div>
      </article>
    </li>
  );
}

/** First screen and the way up. At every stop one Sarvam product works on the same three errands. */
export function Climb({ header }: { header: React.ReactNode }) {
  const own = useClimb((s) => s.task).trim();

  return (
    <div data-climb className="relative">
      <div aria-hidden className="climb-sky absolute inset-0" />
      <div className="relative z-[2]">{header}</div>
      <Hero />
      <ol id="climb" aria-label="How Waw gets a day done with Sarvam" className="pointer-events-none relative z-[2] [&_[data-card]]:pointer-events-auto">
        <Stop n={1} product="Saaras" title="Say it the way you talk." text="This voice note jumps between Hindi and English. Saaras writes down both. Press play.">
          <Hear />
        </Stop>
        <Stop n={2} right product="Token Factory" title="One breath, three tasks." text="DeepSeek V4.1 Flash runs on Sarvam's Token Factory. It finds the tasks, the date, and a first step you can take in five minutes.">
          <Split />
        </Stop>
        <Stop n={3} product="Prism" title="What hurts if it waits?" text="Prism does not write an essay. It answers with a likelihood, and Waw puts your day in that order.">
          <Weigh />
        </Stop>
        <Stop n={4} right product="Document AI" title="Photograph the bill." text="Every block on the page is found and read. Waw keeps the amount and the date, and offers a reminder before it is due.">
          <Read />
        </Stop>
        <Stop n={5} product="105B, Mayura and Bulbul" title="Hear it in your language." text="105B writes the note, Mayura translates it, Bulbul says it. In the app they write your briefing, run the Translate tool and read your papers aloud.">
          <Speak />
        </Stop>
        <Stop n={6} title={own ? `"${own}" is behind you.` : 'And there it is, behind you.'} text="One small step after another, before the sun was down. Put up the flag you like.">
          <FlagMaker />
        </Stop>
      </ol>
    </div>
  );
}
