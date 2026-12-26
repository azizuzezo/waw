'use client';

import { useState } from 'react';
import { ArrowUp, AudioLines } from 'lucide-react';
import { MicButton } from '@/components/assistant/MicButton';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

/** The box where people tell Waw what they need. */
export function Composer({ onSend, busy, placeholder, autoFocus, className, onVoice }: {
  onSend: (text: string) => Promise<boolean>; busy: boolean; placeholder: string; autoFocus?: boolean; className?: string;
  /** Opens the spoken conversation, offered while the box is empty. */
  onVoice?: () => void;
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
      className={cn('flex items-end gap-1 rounded-[1.75rem] border-2 border-transparent bg-card p-1.5 pl-3 transition-colors focus-within:border-primary', className)}
    >
      <textarea
        aria-label="Message to Waw" value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={8000}
        autoFocus={autoFocus} placeholder={placeholder}
        onKeyDown={(e) => {
          // While an input method is composing, Enter picks a word.
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); }
        }}
        className="grow max-h-48 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-3 py-2.5 text-[17px] leading-6 text-foreground outline-none placeholder:text-muted-foreground focus-visible:outline-none"
      />
      <MicButton disabled={busy} onText={(said) => setText((t) => (t ? `${t} ${said}` : said))} />
      {onVoice && !text.trim() && !busy ? (
        <button
          type="button" onClick={onVoice} aria-label="Talk with Waw" title="Talk with Waw"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <AudioLines className="h-5 w-5" aria-hidden />
        </button>
      ) : <button
        type="submit" disabled={busy || !text.trim()} aria-label="Send"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50"
      >
        {busy ? <Spinner label="Waw is working" /> : <ArrowUp className="h-5 w-5" aria-hidden />}
      </button>}
    </form>
  );
}
