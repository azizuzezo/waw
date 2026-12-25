'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { createClient } from '@/lib/db/client';
import { useRealtimeRefresh } from '@/lib/hooks/useRealtime';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn, formatRelativeTime } from '@/lib/utils';
import type { Notification } from '@/types';

export function NotificationsMenu({ className }: { className?: string }) {
  const router = useRouter();
  const db = createClient();
  const userId = useWorkspaceStore((s) => s.currentUser?.id);
  const [items, setItems] = useState<Notification[] | null>(null);
  const unread = items?.filter((n) => !n.read).length ?? 0;

  const load = useCallback(async () => {
    if (!userId) return;
    const { data } = await db.from('notifications').select('*').eq('user_id', userId)
      .order('created_at', { ascending: false }).limit(20);
    setItems((data as Notification[]) ?? []);
  }, [db, userId]);
  useEffect(() => { void load(); }, [load]);
  useRealtimeRefresh([{ table: 'notifications', filter: `user_id=eq.${userId}` }], load, !!userId);

  const markRead = async (id?: string) => {
    setItems((prev) => prev?.map((n) => (!id || n.id === id ? { ...n, read: true } : n)) ?? null);
    const query = db.from('notifications').update({ read: true }).eq('user_id', userId!);
    await (id ? query.eq('id', id) : query);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        className={cn('relative flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', className)}
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-mark px-1 text-[11px] font-bold leading-none text-mark-foreground">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex h-12 items-center justify-between border-b px-4">
          <span className="text-sm font-semibold">Notifications</span>
          {unread > 0 && (
            <button type="button" onClick={() => markRead()} className="text-[13px] font-semibold text-primary hover:underline">Mark all as read</button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto p-1.5">
          {items === null && <p className="p-4 text-sm text-muted-foreground">Loading...</p>}
          {items?.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">Reminders, mentions and assigned tasks show up here.</p>
          )}
          {items?.map((n) => (
            <DropdownMenuItem
              key={n.id}
              onSelect={() => { if (!n.read) void markRead(n.id); if (n.link) router.push(n.link); }}
              className="flex cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5"
            >
              <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-border' : 'bg-primary')} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className={cn('block text-sm text-foreground', !n.read && 'font-semibold')}>{n.title}{!n.read && <span className="sr-only"> (unread)</span>}</span>
                {n.body && <span className="line-clamp-2 block text-[13px] text-muted-foreground">{n.body}</span>}
                <span className="block text-xs text-muted-foreground">{formatRelativeTime(n.created_at)}</span>
              </span>
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
