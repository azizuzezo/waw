'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Check, ChevronDown, ChevronsUpDown, LogOut, Search, Settings } from 'lucide-react';
import { NotificationsMenu } from '@/components/layout/NotificationsMenu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { WMark } from '@/components/ui/block';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { useUIStore } from '@/lib/stores/ui-store';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn, getInitials } from '@/lib/utils';
import { isCurrent, MORE, NAV } from './nav';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const ITEM = cn('flex h-11 items-center gap-1.5 rounded-2xl px-3 text-sm font-semibold transition-colors xl:px-4 xl:text-[15px]', FOCUS);

export function WorkspaceSwitcher() {
  const router = useRouter();
  const { currentWorkspace, workspaces, setCurrentWorkspace } = useWorkspaceStore();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Workspace: ${currentWorkspace?.name}. Switch workspace`}
        className={cn('flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-1.5 text-left transition-colors hover:bg-accent lg:flex-none', FOCUS)}
      >
        <WMark className="w-9 shrink-0 text-[#1257E0] dark:text-[#6F9BFF]" />
        <span className="min-w-0 truncate text-sm font-semibold lg:hidden xl:block xl:max-w-36">{currentWorkspace?.name}</span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
        {workspaces.map((ws) => (
          <DropdownMenuItem key={ws.id} onSelect={() => { setCurrentWorkspace(ws); router.push(`/${ws.slug}/dashboard`); }}>
            <span className="min-w-0 flex-1 truncate">{ws.name}</span>
            {ws.id === currentWorkspace?.id && <Check className="h-4 w-4 text-primary" aria-label="Current" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AccountMenu({ children, align = 'end' }: { children: React.ReactNode; align?: 'start' | 'end' }) {
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const setIsLoggingOut = useUIStore((s) => s.setIsLoggingOut);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-60">
        <DropdownMenuLabel className="truncate">{currentUser?.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={`/${currentWorkspace?.slug}/settings`}><Settings aria-hidden /> Settings</Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setIsLoggingOut(true)}><LogOut aria-hidden /> Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Navigation on wide screens. Phones get MobileBar and BottomNav. */
export function TopBar() {
  const pathname = usePathname();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const slug = currentWorkspace?.slug ?? '';
  const inMore = MORE.find((i) => isCurrent(pathname, slug, i.path));
  const state = (active: boolean) => (active ? 'bg-foreground text-background' : 'hover:bg-accent');

  return (
    <header className="hidden shrink-0 px-8 lg:block">
      <div className="mx-auto grid h-20 max-w-[90rem] grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="-ml-1.5 flex min-w-0"><WorkspaceSwitcher /></div>
        <nav aria-label="Main">
          <ul className="flex items-center xl:gap-0.5">
            {NAV.map((item) => {
              const active = isCurrent(pathname, slug, item.path);
              return <li key={item.path}><Link href={`/${slug}/${item.path}`} aria-current={active ? 'page' : undefined} className={cn(ITEM, state(active))}>{item.label}</Link></li>;
            })}
            <li>
              <DropdownMenu>
                <DropdownMenuTrigger className={cn(ITEM, state(!!inMore))}>{inMore?.label ?? 'More'} <ChevronDown className="h-4 w-4" aria-hidden /></DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  {MORE.map((item) => <DropdownMenuItem key={item.path} asChild><Link href={`/${slug}/${item.path}`}><item.icon aria-hidden /> {item.label}</Link></DropdownMenuItem>)}
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          </ul>
        </nav>
        <div className="flex items-center justify-end gap-0.5">
          <button type="button" aria-label="Search (Ctrl K)" title="Search (Ctrl K)" onClick={() => setCommandPaletteOpen(true)} className={cn('flex h-11 w-11 items-center justify-center rounded-2xl transition-colors hover:bg-accent', FOCUS)}><Search className="h-5 w-5" aria-hidden /></button>
          <NotificationsMenu />
          <ThemeToggle />
          <AccountMenu>
            <button type="button" aria-label="Account" className={cn('ml-2 rounded-2xl', FOCUS)}>
              <Avatar className="h-11 w-11 rounded-2xl">
                <AvatarImage src={currentUser?.avatar_url || ''} alt="" />
                <AvatarFallback className="tone-coral rounded-2xl text-sm font-bold">{getInitials(currentUser?.full_name || currentUser?.email)}</AvatarFallback>
              </Avatar>
            </button>
          </AccountMenu>
        </div>
      </div>
    </header>
  );
}
