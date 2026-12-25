'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

const MESSAGES = [
  ['Your day', 'Pay the hosting invoice first, the site goes offline tonight. The dentist is at 14:00.', '07:00'],
  ['Pay the electricity bill', 'Rp 336.220, due on Sunday', '09:00'],
];
const CHANNELS = ['WhatsApp', 'Email'] as const;

/** The same two reminders, the way each channel shows them. */
export function Reminders() {
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>('WhatsApp');
  const mail = channel === 'Email';
  return (
    <div className="on-sky tone-fog rounded-4xl p-5 sm:p-8">
      <div role="group" aria-label="Show reminders as" className="mb-6 inline-flex rounded-full bg-secondary p-1">
        {CHANNELS.map((c) => (
          <button key={c} type="button" aria-pressed={c === channel} onClick={() => setChannel(c)} className={cn('h-11 rounded-full px-5 font-semibold transition-colors', c === channel ? 'bg-foreground text-background' : 'hover:bg-accent')}>{c}</button>
        ))}
      </div>
      <div key={channel} className="space-y-3">
        {MESSAGES.map(([title, body, at], i) => (
          <div key={title} style={{ '--i': i * 2 } as React.CSSProperties} className={cn('rise bg-card px-5 py-4 text-card-foreground', mail ? 'rounded-2xl' : 'max-w-md rounded-3xl rounded-tl-lg')}>
            <p className="flex justify-between gap-4 text-sm font-semibold text-primary">{mail ? 'Waw' : 'WAW Reminder'}{mail && <span className="font-normal tabular-nums text-muted-foreground">{at}</span>}</p>
            <p className="mt-1 text-[17px] font-semibold">{title}</p>
            <p className="leading-snug">{body}</p>
            {!mail && <p className="mt-1 text-right text-xs tabular-nums text-muted-foreground">{at}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
