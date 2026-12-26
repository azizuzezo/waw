'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

export interface ToolGroup { id: string; name: string; hint: string; tone: string; tools: { name: string; description: string }[] }

const TONES: Record<string, string> = { blue: 'tone-blue', sun: 'tone-sun', mint: 'tone-mint', coral: 'tone-coral', fog: 'bg-[#DCEBFB] text-[#10213F] [--muted-foreground:#445775]', ink: 'bg-white text-[#10213F] [--muted-foreground:#445775]' };

/** Pick a moment on the left, see its tools on the right. The colours are those of the app. */
export function ToolList({ groups }: { groups: ToolGroup[] }) {
  const [open, setOpen] = useState(groups[0].id);
  const group = groups.find((g) => g.id === open) ?? groups[0];
  return (
    <div className="mt-10 grid gap-x-12 gap-y-6 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div role="group" aria-label="Kinds of tools" className="flex flex-wrap gap-x-2 lg:flex-col lg:items-start">
        {groups.map((g) => (
          <button
            key={g.id} type="button" aria-pressed={g.id === group.id} onClick={() => setOpen(g.id)}
            className={cn('display min-h-11 rounded-xl px-2 py-1 text-left text-[1.4rem] transition-[color,translate] duration-200 sm:text-3xl lg:-ml-2 lg:py-2 lg:text-[2.6rem]', g.id === group.id ? 'text-mark lg:translate-x-3' : 'text-foreground/65 hover:text-foreground')}
          >
            {g.name}
          </button>
        ))}
      </div>
      <div key={group.id} className={cn('tool-panel min-h-[25rem] rounded-4xl p-6 sm:p-9', TONES[group.tone])}>
        <p className="font-semibold">{group.hint}</p>
        <dl className="mt-5 divide-y divide-current/15">
          {group.tools.map((t) => (
            <div key={t.name} className="py-3.5">
              <dt className="text-xl font-semibold tracking-[-0.02em]">{t.name}</dt>
              <dd className="mt-0.5 leading-snug text-muted-foreground sm:text-[17px]">{t.description}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
