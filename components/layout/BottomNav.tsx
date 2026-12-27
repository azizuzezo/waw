'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Menu } from 'lucide-react';
import { LinkPendingIcon } from '@/components/layout/NavFeedback';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useWorkspaceStore } from '@/lib/stores/workspace-store';
import { cn } from '@/lib/utils';
import { EXTRA, isCurrent, MORE as LESS_USED, NAV, SETTINGS } from './nav';

const ALL = [...NAV, ...LESS_USED, ...EXTRA, SETTINGS];
const TABS = ['dashboard', 'tasks', 'ask', 'documents'].map((path) => ALL.find((i) => i.path === path)!);
const MORE = ALL.filter((i) => !TABS.includes(i));

const TAB = 'flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/** Phone navigation: the four daily pages, and everything else under More. */
export function BottomNav() {
  const pathname = usePathname();
  const slug = useWorkspaceStore((s) => s.currentWorkspace?.slug) ?? '';
  const [open, setOpen] = useState(false);
  const inMore = MORE.some((i) => isCurrent(pathname, slug, i.path));

  return (
    <nav aria-label="Main" className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 rounded-full bg-background shadow-[0_12px_36px_-14px_rgb(16_33_63/0.55)] lg:hidden">
      <ul className="grid h-[4.25rem] grid-cols-5 gap-0.5 p-1.5">
        {TABS.map((item) => {
          const active = isCurrent(pathname, slug, item.path);
          return (
            <li key={item.path}>
              <Link href={`/${slug}/${item.path}`} aria-current={active ? 'page' : undefined} className={cn(TAB, active ? 'bg-foreground text-background' : 'text-muted-foreground')}>
                <LinkPendingIcon icon={item.icon} className="h-5 w-5" />
                {item.label === 'Documents' ? 'Papers' : item.label}
              </Link>
            </li>
          );
        })}
        <li>
          <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={cn(TAB, inMore ? 'bg-foreground text-background' : 'text-muted-foreground')}>
            <Menu className="h-5 w-5" aria-hidden /> More
          </button>
        </li>
      </ul>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="rounded-t-4xl border-t-0 pb-8">
          <SheetTitle>More</SheetTitle>
          <ul className="mt-4 grid grid-cols-2 gap-2">
            {MORE.map((item) => (
              <li key={item.path}>
                <Link
                  href={`/${slug}/${item.path}`} onClick={() => setOpen(false)}
                  className="flex h-14 items-center gap-3 rounded-2xl bg-secondary px-4 text-[15px] font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <item.icon className="h-5 w-5" aria-hidden /> {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
