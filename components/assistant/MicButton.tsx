'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { toast } from 'sonner';
import { Spinner } from '@/components/ui/spinner';
import { api, errorText } from '@/lib/client/api';
import { cn } from '@/lib/utils';

const MAX_MS = 29_000; // the speech API takes clips of up to 30 seconds

/** Records a short clip and hands back the text. */
export function MicButton({ onText, disabled }: { onText: (text: string) => void; disabled?: boolean }) {
  const [state, setState] = useState<'idle' | 'recording' | 'reading'>('idle');
  const recorder = useRef<MediaRecorder | null>(null);
  useEffect(() => () => recorder.current?.stream.getTracks().forEach((t) => t.stop()), []);

  const start = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast.error('Allow the microphone in your browser to speak to Waw.');
      return;
    }
    const rec = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    const timer = setTimeout(() => rec.state === 'recording' && rec.stop(), MAX_MS);
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = async () => {
      clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
      setState('reading');
      try {
        const type = rec.mimeType.split(';')[0] || 'audio/webm';
        const form = new FormData();
        form.append('audio', new File(chunks, `speech.${type.split('/')[1]}`, { type }));
        const { text } = await api<{ text: string }>('/api/transcribe', form);
        if (text) onText(text);
        else toast.info('No speech was heard. Try again closer to the microphone.');
      } catch (error) {
        toast.error(errorText(error));
      } finally {
        setState('idle');
      }
    };
    recorder.current = rec;
    rec.start();
    setState('recording');
  };

  return (
    <button
      type="button"
      onClick={() => (state === 'recording' ? recorder.current?.stop() : start())}
      disabled={disabled || state === 'reading'}
      aria-label={state === 'recording' ? 'Stop and use what I said' : 'Speak instead of typing'}
      title={state === 'recording' ? 'Stop' : 'Speak (English and Indian languages)'}
      className={cn(
        'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60',
        state === 'recording' ? 'bg-destructive text-destructive-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
      )}
    >
      {state === 'reading' ? <Spinner label="Turning speech into text" /> : state === 'recording' ? <Square className="h-4 w-4 fill-current" aria-hidden /> : <Mic className="h-[18px] w-[18px]" aria-hidden />}
    </button>
  );
}
