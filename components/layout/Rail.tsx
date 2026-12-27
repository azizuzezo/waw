'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Check, ChevronsUpDown, LogOut, Search, Settings } from 'lucide-react';
import { LinkPendingIcon } from '@/components/layout/NavFeedback';
import { NotificationsMenu } from '@/components/layout/NotificationsMenu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { WMark } from '@/components/ui/block';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { LanguageMenu } from '@/components/common/LanguageMenu';
import { useUIStore } from '@/lib/stores/ui-store';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn, getInitials } from '@/lib/utils';
import { isCurrent, MORE, NAV } from './nav';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

export function WorkspaceSwitcher({ compact }: { compact?: boolean }) {
  const router = useRouter();
  const { currentWorkspace, workspaces, setCurrentWorkspace } = useWorkspaceStore();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Workspace: ${currentWorkspace?.name}. Switch workspace`}
        className={cn('flex h-11 min-w-0 items-center gap-2.5 rounded-full text-left transition-colors', compact ? 'w-12 justify-center hover:bg-secondary' : 'flex-1 px-1.5', FOCUS)}
        title={compact ? currentWorkspace?.name : undefined}
      >
        <WMark className="w-9 shrink-0 text-[#172554] dark:text-[#F8FAFC]" />
        {!compact && <><span className="min-w-0 truncate text-sm font-semibold">{currentWorkspace?.name}</span><ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden /></>}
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

export function AccountMenu({ children, side }: { children: React.ReactNode; side?: 'right' }) {
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const setIsLoggingOut = useUIStore((s) => s.setIsLoggingOut);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" side={side} className="w-60">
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

// Fifteen circles have to fit a laptop screen, so they follow its height. The glass, its hover and its focus outline are in globals.css.
const CIRCLE = 'glass-btn flex h-[clamp(2rem,4.75vh,2.875rem)] w-[clamp(2rem,4.75vh,2.875rem)] shrink-0 items-center justify-center rounded-full [&_svg]:h-[18px] [&_svg]:w-[18px]';

/** The name of an icon, shown beside it on hover and keyboard focus. */
function Tip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="group/tip relative">
      {children}
      <span aria-hidden className="pointer-events-none absolute left-full top-1/2 z-50 ml-2.5 -translate-y-1/2 translate-x-1 whitespace-nowrap rounded-full bg-foreground px-3.5 py-1.5 text-[13px] font-semibold text-background opacity-0 transition-[opacity,transform] group-hover/tip:translate-x-0 group-hover/tip:opacity-100 group-has-[:focus-visible]/tip:opacity-100 group-has-[[data-state=open]]/tip:opacity-0">{label}</span>
    </div>
  );
}

/** Navigation on wide screens. Phones get MobileBar and BottomNav. */
export function Rail() {
  const pathname = usePathname();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const slug = currentWorkspace?.slug ?? '';

  return (
    <header className="relative z-20 hidden w-[6.25rem] shrink-0 flex-col items-center py-[2.6vh] lg:flex">
      <WorkspaceSwitcher compact />
      <nav aria-label="Main" className="mt-[1.8vh]">
        <ul className="space-y-[0.8vh]">
          {[...NAV, ...MORE].map((item) => {
            const active = isCurrent(pathname, slug, item.path);
            return (
              <li key={item.path}>
                <Tip label={item.label}>
                  <Link href={`/${slug}/${item.path}`} aria-label={item.label} aria-current={active ? 'page' : undefined} className={cn(CIRCLE, active && 'glass-btn-on')}><LinkPendingIcon icon={item.icon} /></Link>
                </Tip>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-auto space-y-[0.8vh]">
        <Tip label="Search, Ctrl K"><button type="button" aria-label="Search (Ctrl K)" onClick={() => setCommandPaletteOpen(true)} className={CIRCLE}><Search aria-hidden /></button></Tip>
        <Tip label="Notifications"><NotificationsMenu side="right" className={CIRCLE} /></Tip>
        <Tip label="Language"><LanguageMenu compact className={CIRCLE} /></Tip>
        <Tip label="Light or dark"><ThemeToggle className={CIRCLE} /></Tip>
        <Tip label="Account">
          <AccountMenu side="right">
            <button type="button" aria-label="Account" className={cn(CIRCLE, 'glass-btn-photo overflow-hidden')}>
              <Avatar className="h-full w-full">
                <AvatarImage src={currentUser?.avatar_url || ''} alt="" />
                <AvatarFallback className="tone-sun text-sm font-semibold">{getInitials(currentUser?.full_name || currentUser?.email)}</AvatarFallback>
              </Avatar>
            </button>
          </AccountMenu>
        </Tip>
      </div>
    </header>
  );
}
