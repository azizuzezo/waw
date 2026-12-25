'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Menu } from 'lucide-react';
import { LinkPendingIcon } from '@/components/layout/NavFeedback';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';
import { isCurrent, NAV, SETTINGS } from './nav';

const ALL = [...NAV.flatMap((g) => g.items), SETTINGS];
const TABS = ['dashboard', 'tasks', 'ask', 'documents'].map((path) => ALL.find((i) => i.path === path)!);
const MORE = ALL.filter((i) => !TABS.includes(i));

const TAB = 'flex h-full w-full flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/** Phone navigation: the four daily pages, and everything else under More. */
export function BottomNav() {
  const pathname = usePathname();
  const slug = useWorkspaceStore((s) => s.currentWorkspace?.slug) ?? '';
  const [open, setOpen] = useState(false);
  const inMore = MORE.some((i) => isCurrent(pathname, slug, i.path));

  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid h-16 grid-cols-5">
        {TABS.map((item) => {
          const active = isCurrent(pathname, slug, item.path);
          return (
            <li key={item.path}>
              <Link href={`/${slug}/${item.path}`} aria-current={active ? 'page' : undefined} className={cn(TAB, active ? 'text-primary' : 'text-muted-foreground')}>
                <LinkPendingIcon icon={item.icon} className="h-5 w-5" />
                {item.label === 'Ask Waw' ? 'Ask' : item.label}
              </Link>
            </li>
          );
        })}
        <li>
          <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={cn(TAB, inMore ? 'text-primary' : 'text-muted-foreground')}>
            <Menu className="h-5 w-5" aria-hidden /> More
          </button>
        </li>
      </ul>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-8">
          <SheetTitle>More</SheetTitle>
          <ul className="mt-3 grid grid-cols-2 gap-1">
            {MORE.map((item) => (
              <li key={item.path}>
                <Link
                  href={`/${slug}/${item.path}`} onClick={() => setOpen(false)}
                  className="flex h-12 items-center gap-3 rounded-lg px-3 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <item.icon className="h-5 w-5 text-primary" aria-hidden /> {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
