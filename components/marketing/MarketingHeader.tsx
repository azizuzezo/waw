'use client';

import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { LanguageMenu } from '@/components/common/LanguageMenu';
import '@/components/landing/landing.css';

const LINK = 'inline-flex h-11 items-center whitespace-nowrap rounded-2xl px-4 text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** Header of the public pages. */
export function MarketingHeader() {
  return (
    <header className="mx-auto flex h-20 w-full max-w-[92rem] items-center justify-between gap-4 px-4 sm:px-8">
      <Link href="/" aria-label="Waw home" className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Logo height={34} priority /></Link>
      <nav aria-label="Site" className="flex items-center gap-1">
        <Link href="/demo" className={`${LINK} hover:bg-accent max-sm:hidden`}>Demo</Link>
        <Link href="/about" className={`${LINK} hover:bg-accent max-sm:hidden`}>About</Link>
        <Link href="/contact" className={`${LINK} hover:bg-accent max-sm:hidden`}>Contact</Link>
        <LanguageMenu compact />
        <ThemeToggle wipe />
        <Link href="/login" className={`${LINK} hover:bg-accent`}>Sign in</Link>
        <Link href="/try" className={`${LINK} ml-1 bg-foreground px-5 text-background hover:bg-foreground/85`}>Try it</Link>
      </nav>
    </header>
  );
}
