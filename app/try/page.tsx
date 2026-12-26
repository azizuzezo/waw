'use client';

import Link from 'next/link';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { SplitScreen } from '@/components/marketing/SplitScreen';
import { api, errorText, timezone } from '@/lib/client/api';

export default function TryPage() {
  return <SplitScreen><Suspense fallback={null}><Try /></Suspense></SplitScreen>;
}

/** Opens a guest space by itself: following the link is the whole sign-up. */
function Try() {
  const task = useSearchParams().get('task') ?? '';
  const [error, setError] = useState('');
  const started = useRef(false);

  const open = useCallback(async () => {
    setError('');
    try {
      const { path } = await api<{ path: string }>('/api/guest', { timezone: timezone(), task });
      window.location.replace(path);
    } catch (cause) {
      setError(errorText(cause));
    }
  }, [task]);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void open();
  }, [open]);

  return (
    <div aria-live="polite">
      <h1 className="display text-5xl sm:text-6xl">{error ? 'That did not open' : 'Opening your space'}</h1>
      <p className="mt-4 text-lg leading-snug text-muted-foreground">{error || 'No account needed. There is an ordinary week in it to play with, and it is deleted after 7 days.'}</p>
      {error ? (
        <div className="mt-8 flex flex-wrap gap-2"><Button size="xl" onClick={open}>Try again</Button><Button asChild size="xl" variant="outline"><Link href="/login">Sign in with Google</Link></Button></div>
      ) : <div className="mt-9 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full w-2/3 animate-pulse rounded-full bg-primary" /></div>}
    </div>
  );
}
