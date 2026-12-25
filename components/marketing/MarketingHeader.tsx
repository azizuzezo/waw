'use client';

import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';

const LINK = 'inline-flex h-11 items-center whitespace-nowrap rounded-lg px-3 text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** Header of the public pages. */
export function MarketingHeader() {
  return (
    <header className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
      <Link href="/" aria-label="Waw home" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Logo height={34} priority /></Link>
      <nav aria-label="Site" className="flex items-center gap-1">
        <Link href="/about" className={`${LINK} text-muted-foreground hover:text-foreground max-sm:hidden`}>About</Link>
        <Link href="/contact" className={`${LINK} text-muted-foreground hover:text-foreground max-sm:hidden`}>Contact</Link>
        <ThemeToggle />
        <Link href="/login" className={`${LINK} ml-1 bg-primary px-4 text-primary-foreground hover:bg-primary/90 focus-visible:ring-offset-2`}>Sign in</Link>
      </nav>
    </header>
  );
}
