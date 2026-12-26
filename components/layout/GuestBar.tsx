'use client';

import { isGuest } from '@/lib/guest/shared';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';

/** Tells guests what happens to their space. */
export function GuestBar() {
  const { currentUser, currentWorkspace } = useWorkspaceStore();
  if (!isGuest(currentUser?.email) || !currentWorkspace) return null;
  const toGoogle = async () => {
    await fetch('/api/auth/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {});
    window.location.href = '/login';
  };
  return (
    <p className="mx-3 mt-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-2xl bg-card px-4 py-2 text-sm sm:mx-6 lg:ml-2 lg:mr-7 lg:mt-4">
      <span>You are a guest. Everything works except WhatsApp, email and invitations, and this space is deleted after 7 days.</span>
      <button type="button" onClick={toGoogle} className="font-semibold text-primary hover:underline">Start your own with Google</button>
    </p>
  );
}
