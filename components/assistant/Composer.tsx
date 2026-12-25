'use client';

import { useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { MicButton } from '@/components/assistant/MicButton';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

/** The box where people tell Waw what they need. */
export function Composer({ onSend, busy, placeholder, autoFocus, className }: {
  onSend: (text: string) => Promise<boolean>; busy: boolean; placeholder: string; autoFocus?: boolean; className?: string;
}) {
  const [text, setText] = useState('');
  const send = async () => {
    const value = text.trim();
    if (!value || busy) return;
    setText('');
    if (!(await onSend(value))) setText(value); // give the words back if it failed
  };
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); void send(); }}
      className={cn('flex items-end gap-1 rounded-xl border-2 border-input bg-background p-1.5 transition-colors focus-within:border-primary', className)}
    >
      <textarea
        aria-label="Message to Waw" value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={8000}
        autoFocus={autoFocus} placeholder={placeholder}
        onKeyDown={(e) => {
          // While an input method is composing, Enter picks a word.
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); }
        }}
        className="grow max-h-48 min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2 text-[15px] leading-6 text-foreground outline-none placeholder:text-muted-foreground focus-visible:outline-none"
      />
      <MicButton disabled={busy} onText={(said) => setText((t) => (t ? `${t} ${said}` : said))} />
      <button
        type="submit" disabled={busy || !text.trim()} aria-label="Send"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:bg-muted disabled:text-muted-foreground"
      >
        {busy ? <Spinner label="Waw is working" /> : <ArrowUp className="h-5 w-5" aria-hidden />}
      </button>
    </form>
  );
}
