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
    <section aria-labelledby="setup" className="mt-10 rounded-2xl bg-muted px-5 pb-2 pt-4">
      <div className="flex items-center justify-between">
        <h2 id="setup" className="text-base font-bold">Set up in a few minutes</h2>
        <button type="button" aria-label="Hide these steps" onClick={() => { localStorage.setItem(key, '1'); setSteps([]); }} className="-mr-2 flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <ul className="divide-y">
        {steps.map((s) => (
          <li key={s.title}>
            <Link href={`/${currentWorkspace?.slug}/${s.path}`} className="group flex items-center gap-4 rounded py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold group-hover:text-primary">{s.title}</span><span className="block text-sm text-muted-foreground">{s.hint}</span></span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
