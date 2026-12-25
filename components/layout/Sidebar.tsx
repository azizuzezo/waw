'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Check, ChevronsUpDown, LogOut, PanelLeftClose, PanelLeftOpen, Search, Settings } from 'lucide-react';
import { LinkPendingIcon } from '@/components/layout/NavFeedback';
import { NotificationsMenu } from '@/components/layout/NotificationsMenu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { useUIStore } from '@/lib/stores/ui-store';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn, getInitials } from '@/lib/utils';
import { isCurrent, NAV, SETTINGS, type NavItem } from './nav';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function WorkspaceSwitcher({ compact }: { compact?: boolean }) {
  const router = useRouter();
  const { currentWorkspace, workspaces, setCurrentWorkspace } = useWorkspaceStore();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Workspace: ${currentWorkspace?.name}. Switch workspace`}
        className={cn('flex h-11 min-w-0 items-center gap-2.5 rounded-lg px-2 text-left transition-colors hover:bg-accent', FOCUS, !compact && 'flex-1')}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={28} height={28} className="h-7 w-7 shrink-0 rounded-[7px]" />
        {!compact && (
          <>
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-foreground">{currentWorkspace?.name}</span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {workspaces.map((ws) => (
          <DropdownMenuItem key={ws.id} onSelect={() => { setCurrentWorkspace(ws); router.push(`/${ws.slug}/dashboard`); }} className="gap-2">
            <span className="min-w-0 flex-1 truncate">{ws.name}</span>
            {ws.id === currentWorkspace?.id && <Check className="h-4 w-4 text-primary" aria-label="Current" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AccountMenu({ children, align = 'start' }: { children: React.ReactNode; align?: 'start' | 'end' }) {
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const setIsLoggingOut = useUIStore((s) => s.setIsLoggingOut);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-60">
        <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{currentUser?.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={`/${currentWorkspace?.slug}/settings`}><Settings className="mr-2 h-4 w-4" aria-hidden /> Settings</Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setIsLoggingOut(true)}>
          <LogOut className="mr-2 h-4 w-4" aria-hidden /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const { currentWorkspace, currentUser, sidebarCollapsed: compact, toggleSidebar } = useWorkspaceStore();
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const slug = currentWorkspace?.slug ?? '';

  const link = (item: NavItem) => {
    const active = isCurrent(pathname, slug, item.path);
    return (
      <li key={item.path}>
        <Link
          href={`/${slug}/${item.path}`}
          aria-current={active ? 'page' : undefined}
          aria-label={compact ? item.label : undefined}
          title={compact ? item.label : undefined}
          className={cn(
            'flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors', FOCUS,
            active ? 'bg-background font-semibold text-foreground' : 'font-medium text-muted-foreground hover:bg-accent hover:text-foreground',
            compact && 'justify-center px-0',
          )}
        >
          <LinkPendingIcon icon={item.icon} className={cn('h-[18px] w-[18px] shrink-0', active && 'text-primary')} />
          {!compact && item.label}
        </Link>
      </li>
    );
  };

  return (
    <aside className={cn('sidebar-transition hidden h-full shrink-0 flex-col bg-canvas lg:flex', compact ? 'w-[4.5rem]' : 'w-64')}>
      <div className={cn('flex items-center gap-1 px-3 pt-3', compact && 'flex-col')}>
        <WorkspaceSwitcher compact={compact} />
        <NotificationsMenu />
      </div>

      <div className="px-3 pt-2">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Search"
          className={cn('flex h-10 w-full items-center gap-3 rounded-lg border border-sidebar-border px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground', FOCUS, compact && 'justify-center px-0')}
        >
          <Search className="h-4 w-4 shrink-0" aria-hidden />
          {!compact && <><span className="flex-1 text-left">Search</span><kbd className="font-sans text-xs">Ctrl K</kbd></>}
        </button>
      </div>

      <nav aria-label="Main" className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {NAV.map((group) => (
          <div key={group.heading ?? 'top'}>
            {group.heading && (compact
              ? <hr className="mx-2 mb-3" />
              : <h2 className="px-3 pb-1 text-xs font-semibold tracking-normal text-muted-foreground">{group.heading}</h2>)}
            <ul className="space-y-0.5">{group.items.map(link)}</ul>
          </div>
        ))}
      </nav>

      <div className={cn('flex items-center gap-1 border-t border-sidebar-border p-3', compact && 'flex-col')}>
        <AccountMenu>
          <button type="button" aria-label="Account" className={cn('flex h-10 min-w-0 items-center gap-2.5 rounded-lg px-2 text-left transition-colors hover:bg-accent', FOCUS, !compact && 'flex-1')}>
            <Avatar className="h-7 w-7">
              <AvatarImage src={currentUser?.avatar_url || ''} alt="" />
              <AvatarFallback className="text-[11px]">{getInitials(currentUser?.full_name || currentUser?.email)}</AvatarFallback>
            </Avatar>
            {!compact && <span className="min-w-0 truncate text-sm font-semibold text-foreground">{currentUser?.full_name || currentUser?.email}</span>}
          </button>
        </AccountMenu>
        <ThemeToggle />
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={compact ? 'Widen the sidebar' : 'Narrow the sidebar'}
          title={compact ? 'Widen the sidebar' : 'Narrow the sidebar'}
          className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground', FOCUS)}
        >
          {compact ? <PanelLeftOpen className="h-[18px] w-[18px]" aria-hidden /> : <PanelLeftClose className="h-[18px] w-[18px]" aria-hidden />}
        </button>
      </div>
    </aside>
  );
}
