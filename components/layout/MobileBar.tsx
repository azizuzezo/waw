'use client';

import { Search } from 'lucide-react';
import { NotificationsMenu } from '@/components/layout/NotificationsMenu';
import { AccountMenu, WorkspaceSwitcher } from '@/components/layout/Rail';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { LanguageMenu } from '@/components/common/LanguageMenu';
import { useUIStore } from '@/lib/stores/ui-store';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { getInitials } from '@/lib/utils';

/** Top bar below the lg breakpoint. */
export function MobileBar() {
  const currentUser = useWorkspaceStore((s) => s.currentUser);
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen);
  return (
    <header className="flex h-16 shrink-0 items-center gap-0.5 px-3 lg:hidden">
      <WorkspaceSwitcher />
      <button
        type="button" aria-label="Search" onClick={() => setCommandPaletteOpen(true)}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Search className="h-5 w-5" aria-hidden />
      </button>
      <NotificationsMenu />
      <LanguageMenu compact />
      <ThemeToggle />
      <AccountMenu>
        <button type="button" aria-label="Account" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Avatar className="h-9 w-9 rounded-full">
            <AvatarImage src={currentUser?.avatar_url || ''} alt="" />
            <AvatarFallback className="tone-sun text-xs font-semibold">{getInitials(currentUser?.full_name || currentUser?.email)}</AvatarFallback>
          </Avatar>
        </button>
      </AccountMenu>
    </header>
  );
}
