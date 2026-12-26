'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download, Mic, Square } from 'lucide-react';
import { toast } from 'sonner';
import { CopyButton } from '@/components/tools/ToolOutput';
import { Block } from '@/components/ui/block';
import { Button } from '@/components/ui/button';
import { SPOKEN } from '@/lib/ai/languages';
import { api, errorText } from '@/lib/client/api';
import { toWav } from '@/lib/client/record';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';

const MAX_SECONDS = 29;
const SAMPLE = '/voice/en.mp3';

interface Dub { url: string; text: string }

/** Say it once, send it in the language of the person who gets it, still in your voice. */
export default function VoiceMessagePage() {
  const slug = useWorkspaceStore((s) => s.currentWorkspace?.slug);
  const [language, setLanguage] = useState('hi-IN');
  const [clip, setClip] = useState<{ file: File; url: string } | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dub, setDub] = useState<(Dub & { language: string }) | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; recorder.current?.stream.getTracks().forEach((t) => t.stop()); }; }, []);
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url); }, [clip]);
  useEffect(() => {
    if (!recording) return;
    const from = Date.now();
    const timer = setInterval(() => {
      const now = Math.floor((Date.now() - from) / 1000);
      setSeconds(now);
      if (now >= MAX_SECONDS && recorder.current?.state === 'recording') recorder.current.stop();
    }, 200);
    return () => clearInterval(timer);
  }, [recording]);

  const use = async (blob: Blob) => {
    try {
      const file = await toWav(blob, MAX_SECONDS);
      if (!alive.current) return;
      setClip({ file, url: URL.createObjectURL(file) });
      setDub(null);
    } catch {
      toast.error('That recording could not be read. Try again.');
    }
  };
  const record = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast.error('Allow the microphone in your browser to record a message.');
      return;
    }
    const rec = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      setRecording(false);
      if (alive.current) void use(new Blob(chunks, { type: rec.mimeType }));
    };
    recorder.current = rec;
    rec.start();
    setSeconds(0);
    setRecording(true);
  };
  const sample = async () => use(await (await fetch(SAMPLE)).blob());

  const run = async () => {
    if (!clip || busy) return;
    setBusy(true);
    setDub(null);
    try {
      const form = new FormData();
      form.append('audio', clip.file);
      form.append('language', language);
      const { job } = await api<{ job: string }>('/api/dub', form);
      const until = Date.now() + 4 * 60_000;
      while (alive.current) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        const now = await api<{ status: string } & Partial<Dub>>('/api/dub', { job });
        if (now.status === 'ready') { setDub({ url: now.url!, text: now.text!, language }); break; }
        if (Date.now() > until) throw new Error('This is taking too long. Try again in a few minutes.');
      }
    } catch (error) {
      if (alive.current) toast.error(errorText(error));
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  const target = SPOKEN.find((l) => l.code === (dub?.language ?? language))!;

  return (
    <div>
      <Link href={`/${slug}/tools`} className="-ml-2 inline-flex h-11 items-center gap-2 rounded-xl px-2 font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ArrowLeft className="h-4 w-4" aria-hidden /> All tools</Link>
      <div className="mt-2 grid grid-cols-1 items-stretch gap-3 pb-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Block tone="sun" order={0} className="space-y-6">
          <div>
            <h1 className="display text-[2.5rem] sm:text-[3.25rem]">Say it in their language</h1>
            <p className="mt-3 text-[17px] leading-snug text-muted-foreground">Record the message you keep putting off. They hear your own voice, in the language they speak at home.</p>
          </div>
          <div>
            <h2 className="font-semibold">Your message, up to 30 seconds</h2>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {recording
                ? <Button type="button" size="xl" variant="destructive" onClick={() => recorder.current?.stop()}><Square aria-hidden className="fill-current" /> Stop, {seconds} s</Button>
                : <Button type="button" size="xl" variant={clip ? 'outline' : 'default'} onClick={record} disabled={busy}><Mic aria-hidden /> {clip ? 'Record again' : 'Record'}</Button>}
              {!clip && !recording && <Button type="button" size="xl" variant="ghost" onClick={sample}>Use an example</Button>}
            </div>
            {clip && !recording && <audio controls src={clip.url} className="mt-4 w-full" aria-label="Your message" />}
          </div>
          <fieldset>
            <legend className="font-semibold">They speak</legend>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {SPOKEN.map((l) => (
                <button key={l.code} type="button" aria-pressed={language === l.code} aria-label={l.name} title={l.name} disabled={busy} onClick={() => setLanguage(l.code)} className={cn('h-11 rounded-full px-4 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', language === l.code ? 'bg-foreground text-background' : 'bg-secondary hover:bg-accent')}><span lang={l.code}>{l.own}</span></button>
              ))}
            </div>
          </fieldset>
          <Button type="button" size="xl" onClick={run} loading={busy} disabled={!clip || recording} className="w-full sm:w-auto">{busy ? 'Working on it' : `Say it in ${SPOKEN.find((l) => l.code === language)!.name}`}</Button>
        </Block>

        <section aria-label="Result" aria-live="polite" aria-busy={busy} className="tone-fog rounded-3xl p-5 sm:rounded-4xl sm:p-7 lg:min-h-[32rem]">
          {busy ? <p className="max-w-md animate-pulse text-2xl font-semibold leading-tight tracking-[-0.03em]">Learning your voice and saying it in {target.name}. This takes one to two minutes.</p>
            : dub ? (
              <div>
                <h2 className="display text-4xl">In {target.name}, in your voice</h2>
                <audio controls autoPlay src={dub.url} className="mt-6 w-full" aria-label={`Your message in ${target.name}`} />
                <p lang={dub.language} className="mt-5 text-xl font-medium leading-relaxed">{dub.text}</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline" className="h-9"><a href={dub.url} download><Download aria-hidden /> Save the audio</a></Button>
                  <CopyButton text={dub.text} label="Copy the words" />
                </div>
                <p className="mt-6 text-[13px] text-muted-foreground">Listen before you send it. Waw does not keep your recording, and only use your own voice or one you may use.</p>
              </div>
            ) : <p className="max-w-md text-2xl font-semibold leading-tight tracking-[-0.03em] text-muted-foreground">Your message shows up here, spoken and written. You can use this three times a day.</p>}
        </section>
      </div>
    </div>
  );
}
