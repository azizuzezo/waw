'use client';

import { useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { Lines } from '@/components/documents/PaperStack';
import { cn } from '@/lib/utils';

const PAPERS = [
  { name: 'Lease', about: 'House, Jl. Kenanga', label: 'Renewal notice', date: '22 Jan', remind: '15 January', look: 'landing-paper-cream -rotate-[5deg] translate-y-5' },
  { name: 'Electricity', about: 'Rp 336.220', label: 'Payment due', date: 'Sunday', remind: 'Saturday', look: 'landing-paper-white rotate-3 z-[1]' },
  { name: 'Passport', about: 'Dewi', label: 'Expires', date: '14 Mar', remind: '14 February', look: 'landing-paper-mint -rotate-2 translate-y-4' },
];

/** Three papers on the desk. Pressing one sets its reminder. */
export function Papers({ compact = false }: { compact?: boolean }) {
  const [set, setSet] = useState<string[]>([]);
  const [said, setSaid] = useState('Press a paper to be reminded of it.');

  const press = (p: (typeof PAPERS)[number]) => {
    const on = set.includes(p.name);
    setSet(on ? set.filter((n) => n !== p.name) : [...set, p.name]);
    setSaid(on ? `No reminder for ${p.name.toLowerCase()} now.` : `${p.name}: Waw will remind you on ${p.remind}.`);
  };

  return (
    <div>
      <div className={cn('flex justify-center gap-2', !compact && 'sm:gap-4')}>
        {PAPERS.map((p) => {
          const on = set.includes(p.name);
          const Icon = on ? BellRing : Bell;
          return (
            <button
              key={p.name} type="button" aria-pressed={on} onClick={() => press(p)}
              aria-label={`Remind me: ${p.name}, ${p.about}. ${p.label} ${p.date}`}
              className={cn(
                'landing-paper flex w-1/3 max-w-48 flex-col rounded-2xl p-2.5 text-left transition-transform duration-300 hover:z-10 hover:-translate-y-1 hover:rotate-0 active:scale-[0.98]',
                compact ? 'h-52 sm:p-3' : 'aspect-[5/8] sm:rounded-3xl sm:p-4', p.look, on && 'z-[2] translate-y-0 rotate-0',
              )}
            >
              <span className="flex w-full items-center justify-between gap-1">
                <span className={cn('truncate font-semibold max-sm:text-sm', !compact && 'sm:text-lg')}>{p.name}</span>
                <Icon aria-hidden className={cn('h-4 w-4 shrink-0 max-sm:hidden', !on && 'opacity-60')} />
              </span>
              <span className={cn('mb-4 w-full truncate text-xs text-[color:var(--quiet)]', !compact && 'sm:text-sm')}>{p.about}</span>
              <Lines />
              <span className={cn('mt-auto w-full rounded-xl px-2 py-2 leading-tight transition-colors sm:px-2.5', on ? 'bg-[#FFC44D] text-[#10213F]' : 'bg-[color:var(--slip)]')}>
                <span className="block text-[11px] sm:truncate sm:text-xs">{on ? 'Reminder set' : p.label}</span>
                <span className="block truncate font-semibold max-sm:text-sm">{p.date}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p role="status" className={cn('text-center', compact ? 'mt-8 text-sm text-muted-foreground' : 'mt-12 font-medium')}>{said}</p>
    </div>
  );
}
