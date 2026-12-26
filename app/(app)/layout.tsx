'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { useUIStore } from '@/lib/stores/ui-store';
import { Rail } from '@/components/layout/Rail';
import { WMark } from '@/components/ui/block';
import { GuestBar } from '@/components/layout/GuestBar';
import { MobileBar } from '@/components/layout/MobileBar';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { TaskDetailSheet } from '@/components/tasks/TaskDetailSheet';
import { PageTransition } from '@/components/layout/PageTransition';
import { BottomNav } from '@/components/layout/BottomNav';
import { RouteProgress } from '@/components/layout/NavFeedback';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import type { Workspace } from '@/types';
import { useT } from '@/lib/i18n/useT';
import { cn } from '@/lib/utils';

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = useT('appLayout');
  const router = useRouter();
  const pathname = usePathname();
  const {
    currentWorkspace,
    currentUser,
    setCurrentWorkspace,
    setWorkspaces,
    setCurrentUser,
  } = useWorkspaceStore();
  const { commandPaletteOpen, setCommandPaletteOpen } = useUIStore();
  const [loading, setLoading] = useState(true);

  const db = createClient();

  // 1. Initial State Fetching
  useEffect(() => {
    async function initUserAndWorkspaces() {
      try {
        const { data: { user } } = await db.auth.getUser();
        if (!user) {
          setLoading(false);
          return;
        }

        // Fetch Profile
        const { data: profile } = await db
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single();

        setCurrentUser(profile || {
          id: user.id,
          email: user.email!,
          full_name: user.user_metadata?.full_name || null,
          avatar_url: user.user_metadata?.avatar_url || null,
          bio: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });

        // Fetch Workspaces
        const { data: wsMembers } = await db
          .from('workspace_members')
          .select('workspaces(*)')
          .eq('user_id', user.id);

        const fetchedWorkspaces = (wsMembers?.map((m: any) => m.workspaces).filter(Boolean) || []) as Workspace[];
        setWorkspaces(fetchedWorkspaces);

        if (fetchedWorkspaces.length > 0) {
          if (!currentWorkspace || !fetchedWorkspaces.some(w => w.id === currentWorkspace.id)) {
            setCurrentWorkspace(fetchedWorkspaces[0]);
          }
        } else {
          // Landed on a workspace-scoped page (e.g. a stale bookmark, or
          // removed from their only workspace) with no workspace at all —
          // send them through the same join-or-create choice a brand-new
          // user gets, instead of a second, lesser "create workspace" modal.
          router.replace('/welcome');
          return;
        }
      } catch (err) {
        console.error('Error initializing app state:', err);
      } finally {
        setLoading(false);
      }
    }

    initUserAndWorkspaces();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live-sync the signed-in user's profile and workspaces across tabs.
  const refreshAccount = async () => {
    if (!currentUser?.id) return;
    const [{ data: profile }, { data: wsMembers }] = await Promise.all([
      db.from('profiles').select('*').eq('id', currentUser.id).single(),
      db.from('workspace_members').select('workspaces(*)').eq('user_id', currentUser.id),
    ]);
    if (profile) setCurrentUser(profile);
    const fetched = (wsMembers?.map((m: any) => m.workspaces).filter(Boolean) || []) as Workspace[];
    if (fetched.length === 0) return;
    setWorkspaces(fetched);
    const cur = useWorkspaceStore.getState().currentWorkspace;
    setCurrentWorkspace(fetched.find((w) => w.id === cur?.id) ?? fetched[0]);
  };
  useRealtimeRefresh(
    [
      { table: 'workspace_members', filter: `user_id=eq.${currentUser?.id}` },
      { table: 'profiles', filter: `id=eq.${currentUser?.id}` },
      { table: 'workspaces', filter: `id=eq.${currentWorkspace?.id}` },
    ],
    refreshAccount,
    !!currentUser?.id,
  );

  // Keyboard shortcut listener (Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  if (loading) {
    return (
      <div role="status" aria-label={t('layoutLoadingWorkspace')} className="tone-blue flex min-h-dvh items-center justify-center overflow-hidden">
        <WMark className="w-40 animate-pulse text-white" />
      </div>
    );
  }

  return (
    <div className="on-sky flex h-dvh overflow-hidden">
      <RouteProgress />
      <Rail />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileBar />
        <GuestBar />
        <main className="relative min-h-0 flex-1 overflow-y-auto px-3 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-2 sm:px-6 lg:pb-6 lg:pl-2 lg:pr-7 lg:pt-7">
          {/* Ask and Notes scroll inside themselves; the other pages grow. */}
          <div className={cn('mx-auto max-w-[90rem]', /\/(ask|notes)$/.test(pathname) ? 'h-full' : 'min-h-full')}><PageTransition>{children}</PageTransition></div>
        </main>
      </div>
      <BottomNav />
      <CommandPalette />
      <TaskDetailSheet />
    </div>
  );
}
