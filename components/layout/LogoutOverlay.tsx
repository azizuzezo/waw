'use client';

import { useEffect } from 'react';
import { WMark } from '@/components/ui/block';
import { createClient } from '@/lib/db/client';
import { useUIStore } from '@/lib/stores/ui-store';

/** Covers the app while the session ends, then goes to the sign-in page. */
export function LogoutOverlay() {
  const leaving = useUIStore((s) => s.isLoggingOut);
  useEffect(() => {
    if (!leaving) return;
    createClient().auth.signOut().catch((error: unknown) => console.error('Sign out failed:', error)).finally(() => { window.location.href = '/login'; });
  }, [leaving]);
  if (!leaving) return null;
  return (
    <div role="status" className="tone-blue fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-6">
      <WMark className="w-32 animate-pulse" />
      <p className="text-lg font-semibold">Signing you out</p>
    </div>
  );
}
