'use client';

import { useEffect, useState } from 'react';
import { ListenButton } from '@/components/common/ListenButton';
import { Block } from '@/components/ui/block';
import { Skeleton } from '@/components/ui/skeleton';
import { api, today } from '@/lib/client/api';
import { useLocale } from '@/lib/i18n/locale-context';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

/** A short look at the day ahead, written by DeepSeek and read aloud by Bulbul. */
export function Briefing() {
  const workspaceId = useWorkspaceStore((s) => s.currentWorkspace?.id);
  const { locale } = useLocale();
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!workspaceId) { setLoading(false); return; }
    const key = `waw-briefing-${today()}-${workspaceId}-${locale}`;
    try {
      const kept = localStorage.getItem(key);
      if (kept) { setText(kept); setLoading(false); return; }
    } catch { /* private mode */ }
    let alive = true;
    setLoading(true);
    api<{ text: string }>('/api/briefing', { workspaceId, locale })
      .then((r) => {
        if (!alive || !r.text) return;
        setText(r.text);
        try { localStorage.setItem(key, r.text); } catch { /* private mode */ }
      })
      .catch(() => { /* the day still works without it */ })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [workspaceId, locale]);

  if (!loading && !text) return null;
  const voice = locale === 'en' || locale === 'id' ? 'en-IN' : locale;
  return (
    <Block tone="fog" aria-labelledby="briefing" className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-3 p-5 sm:mb-3.5 sm:p-5">
      <div className="min-w-0 flex-1">
        <h2 id="briefing" className="text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">Today&apos;s briefing</h2>
        {loading ? <Skeleton className="mt-2 h-5 w-3/4" /> : <p className="mt-1 text-[15px] leading-snug">{text}</p>}
      </div>
      {text && <ListenButton text={text} defaultLanguage={voice} />}
    </Block>
  );
}
