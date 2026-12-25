'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { api } from '@/lib/client/api';
import { createClient } from '@/lib/db/client';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

/** What makes Waw useful on day one. Gone once done or dismissed. */
export function SetupSteps() {
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const [steps, setSteps] = useState<{ title: string; hint: string; path: string }[]>([]);
  const workspaceId = currentWorkspace?.id;
  const key = `waw-setup-hidden:${currentUser?.id}`;

  useEffect(() => {
    if (!workspaceId || localStorage.getItem(key)) return;
    let stale = false;
    Promise.all([
      api<{ settings: { phoneVerified: boolean; briefingEnabled: boolean } }>('/api/settings/notifications'),
      createClient().from('documents').select('id').eq('workspace_id', workspaceId).limit(1),
    ]).then(([{ settings }, { data }]) => {
      if (stale) return;
      setSteps([
        ...(settings.phoneVerified ? [] : [{ title: 'Get reminders on WhatsApp', hint: 'Add your number, and message Waw from there too', path: 'settings?tab=notifications' }]),
        ...(data?.length ? [] : [{ title: 'Scan one paper with a deadline', hint: 'A bill, a lease or a passport', path: 'documents' }]),
        ...(settings.briefingEnabled ? [] : [{ title: 'Get your day sent every morning', hint: 'By WhatsApp or email, at a time you pick', path: 'settings?tab=notifications' }]),
      ]);
    }, () => {});
    return () => { stale = true; };
  }, [workspaceId, key]);

  if (!steps.length) return null;
  return (
    <section aria-labelledby="setup" className="pt-3">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="setup" className="text-2xl font-extrabold tracking-[-0.035em]">Set up in a few minutes</h2>
        <button type="button" aria-label="Hide these steps" onClick={() => { localStorage.setItem(key, '1'); setSteps([]); }} className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] sm:gap-4">
        {steps.map((s) => (
          <li key={s.title}>
            <Link href={`/${currentWorkspace?.slug}/${s.path}`} className="group flex h-full items-center gap-4 rounded-3xl border-2 border-border p-5 transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="min-w-0 flex-1"><span className="block text-lg font-bold leading-tight tracking-[-0.02em]">{s.title}</span><span className="mt-1 block text-[15px] leading-snug text-muted-foreground">{s.hint}</span></span>
              <ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
