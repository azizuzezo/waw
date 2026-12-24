'use client';

import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { useUIStore } from '@/lib/stores/ui-store';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { cn, getInitials } from '@/lib/utils';
import {
  Bell, Search, Sparkles, Layers,
  ChevronRight, Calendar, Settings, FolderKanban, Users, LogOut, Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/db/client';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Notification } from '@/types';
import { formatRelativeTime } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { useT } from '@/lib/i18n/useT';

export function Header() {
  const t = useT('appLayout');
  const pathname = usePathname();
  const router = useRouter();
  const { currentWorkspace, currentUser } = useWorkspaceStore();
  const { setCommandPaletteOpen, notificationPanelOpen, setNotificationPanelOpen, setIsLoggingOut } = useUIStore();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(true);
  const [markingAllRead, setMarkingAllRead] = useState(false);

  const db = createClient();

  // Fetch real-time user notifications
  useEffect(() => {
    if (!currentUser) return;
    const currentUserId = currentUser.id;

    async function fetchNotifications() {
      setNotifLoading(true);
      const { data } = await db
        .from('notifications')
        .select('*')
        .eq('user_id', currentUserId)
        .order('created_at', { ascending: false })
        .limit(10);

      if (data) {
        const notificationsList = data as Notification[];
        setNotifications(notificationsList);
        setUnreadCount(notificationsList.filter((n) => !n.read).length);
      }
      setNotifLoading(false);
    }

    fetchNotifications();
  }, [currentUser]);

  // Mark all as read handler
  const handleMarkAllRead = async () => {
    if (!currentUser) return;
    setMarkingAllRead(true);
    try {
      await db
        .from('notifications')
        .update({ read: true })
        .eq('user_id', currentUser.id);

      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } finally {
      setMarkingAllRead(false);
    }
  };

  // Clicking a notification marks it read and opens what it points at
  // (a task's own page, a project, a meeting ...).
  const handleOpenNotification = (n: Notification) => {
    if (!n.read) {
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setUnreadCount((c) => Math.max(0, c - 1));
      db.from('notifications').update({ read: true }).eq('id', n.id).then(() => {});
    }
    if (n.link) router.push(n.link);
  };

  // Derive page breadcrumbs from path
  const getBreadcrumbs = () => {
    const parts = pathname.split('/').filter(Boolean);
    if (parts.length <= 1) return [{ label: t('breadcrumbDashboard'), icon: Layers }];

    // Skip the workspace slug (parts[0])
    const pathLabel = parts[1];
    switch (pathLabel) {
      case 'dashboard':
        return [{ label: t('breadcrumbDashboard'), icon: Layers }];
      case 'projects':
        return [{ label: t('breadcrumbProjects'), icon: FolderKanban }];
      case 'tasks':
        return [{ label: t('breadcrumbTasks'), icon: FolderKanban }];
      case 'inbox':
        return [{ label: t('breadcrumbInbox'), icon: Layers }];
      case 'calendar':
        return [{ label: t('breadcrumbCalendar'), icon: Calendar }];
      case 'notes':
        return [{ label: t('breadcrumbNotes'), icon: Layers }];
      case 'team':
        return [{ label: t('breadcrumbTeam'), icon: Users }];
      case 'settings':
        return [{ label: t('breadcrumbSettings'), icon: Settings }];
      default:
        return [{ label: t('breadcrumbDefault'), icon: Layers }];
    }
  };

  const breadcrumbs = getBreadcrumbs();

  return (
    <header className="h-16 border-b border-border bg-card/40 backdrop-blur-md flex items-center justify-between px-4 sm:px-6 lg:px-8 z-10 select-none">
      {/* Left: Breadcrumbs */}
      <div className="flex items-center gap-1.5 text-sm">
        <span className="font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer text-xs">
          {currentWorkspace?.name || t('headerWorkspaceFallback')}
        </span>
        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
        {breadcrumbs.map((b, idx) => (
          <div key={idx} className="flex items-center gap-1.5 font-bold text-foreground">
            <span className="text-xs">{b.label}</span>
          </div>
        ))}
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-3">
        {/* Search Input Bar Trigger */}
        <button
          data-tour="global-search"
          onClick={() => setCommandPaletteOpen(true)}
          className="hidden sm:flex items-center gap-2 h-9 w-48 lg:w-64 border border-input rounded-lg bg-background px-3 py-2 text-xs text-muted-foreground hover:border-ring/50 transition-colors"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="text-left flex-1">{t('headerSearchPlaceholder')}</span>
          <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-0.5 rounded border bg-muted px-1.5 font-mono text-[9px] font-medium opacity-100">
            <span className="text-[10px]">⌘</span>K
          </kbd>
        </button>

        {/* Mobile Search Button */}
        <Button variant="ghost" size="icon" className="sm:hidden" onClick={() => setCommandPaletteOpen(true)}>
          <Search className="h-4 w-4" />
        </Button>

        {/* Notifications Popover Dropdown */}
        <DropdownMenu open={notificationPanelOpen} onOpenChange={setNotificationPanelOpen}>
          <DropdownMenuTrigger asChild>
            <Button data-tour="notifications" variant="ghost" size="icon" className="relative rounded-lg h-9 w-9 text-muted-foreground hover:text-foreground">
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-3 min-w-3 px-1 rounded-full bg-primary text-[8px] font-bold text-primary-foreground flex items-center justify-center pulse-ring">
                  {unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 p-0 rounded-2xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between p-4 bg-muted/40 border-b border-border">
              <span className="text-xs font-bold text-foreground">{t('headerNotificationsTitle')}</span>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  disabled={markingAllRead}
                  className="flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline disabled:opacity-50 disabled:no-underline"
                >
                  {markingAllRead && <Loader2 className="h-3 w-3 animate-spin" />}
                  {t('headerMarkAllRead')}
                </button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-border">
              {notifLoading ? (
                <div className="space-y-px divide-y divide-border">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="p-3.5 flex flex-col gap-2">
                      <Skeleton className="h-3 w-3/4" />
                      <Skeleton className="h-2.5 w-full" />
                      <Skeleton className="h-2 w-16" />
                    </div>
                  ))}
                </div>
              ) : notifications.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  {t('headerNotificationsEmpty')}
                </div>
              ) : (
                notifications.map((n) => (
                  <DropdownMenuItem
                    key={n.id}
                    onSelect={() => handleOpenNotification(n)}
                    className={cn(
                      "p-3.5 focus:bg-accent/40 flex flex-col items-start gap-1 cursor-pointer",
                      !n.read && "bg-primary/5 hover:bg-primary/10"
                    )}
                  >
                    <div className="flex items-center gap-1.5 w-full">
                      <span className="text-[11px] font-bold text-foreground flex-1">{n.title}</span>
                      {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-primary" />}
                    </div>
                    {n.body && <p className="text-[10px] text-muted-foreground line-clamp-2 leading-relaxed">{n.body}</p>}
                    <span className="text-[9px] text-muted-foreground/80 mt-1">{formatRelativeTime(n.created_at)}</span>
                  </DropdownMenuItem>
                ))
              )}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Theme toggle */}
        <ThemeToggle />

        {/* Workspace Quick Actions */}
        <Badge variant="success" className="gap-1 hidden md:inline-flex py-1 px-2.5">
          <Sparkles className="h-3 w-3 text-emerald-500 fill-current" />
          <span>{t('headerWorkspaceActiveBadge')}</span>
        </Badge>

        {/* Mobile profile/menu (sidebar is hidden on mobile) */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild className="lg:hidden">
            <button className="rounded-full active:scale-95 transition-transform">
              <Avatar className="h-8 w-8 border border-border">
                <AvatarImage src={currentUser?.avatar_url || ''} />
                <AvatarFallback className="text-[10px]">{getInitials(currentUser?.full_name)}</AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="truncate">
              {currentUser?.full_name || currentUser?.email}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href={`/${currentWorkspace?.slug}/notes`}><Layers className="h-4 w-4 mr-2" /> {t('dropdownNotes')}</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/${currentWorkspace?.slug}/team`}><Users className="h-4 w-4 mr-2" /> {t('dropdownTeamMembers')}</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/${currentWorkspace?.slug}/settings`}><Settings className="h-4 w-4 mr-2" /> {t('dropdownSettings')}</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => setIsLoggingOut(true)}
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <LogOut className="h-4 w-4 mr-2" /> {t('dropdownLogout')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
