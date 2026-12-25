'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

export interface ToolGroup { id: string; name: string; tools: { name: string; description: string }[] }

/** Every tool by name. Pressing one says what it does, under its own group. */
export function ToolList({ groups }: { groups: ToolGroup[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <dl className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
      {groups.map((g) => (
        <div key={g.id} className="border-t border-foreground/20 pt-4">
          <dt className="text-xl font-semibold tracking-[-0.02em]">{g.name}</dt>
          <dd className="mt-3">
            <div className="flex flex-wrap gap-1.5">
              {g.tools.map((t) => (
                <button key={t.name} type="button" aria-pressed={open === t.name} onClick={() => setOpen(open === t.name ? null : t.name)} className={cn('min-h-11 rounded-full px-4 py-1.5 text-left text-[15px] font-medium transition-colors active:scale-[0.98]', open === t.name ? 'bg-foreground text-background' : 'bg-card text-card-foreground hover:bg-accent')}>{t.name}</button>
              ))}
            </div>
            <p role="status" className="mt-3 leading-snug empty:mt-0 text-muted-foreground">{g.tools.find((t) => t.name === open)?.description}</p>
          </dd>
        </div>
      ))}
    </dl>
  );
}
