import Link from 'next/link';
import type { Metadata } from 'next';
import { Logo } from '@/components/brand/Logo';
import { NOINDEX } from '@/lib/seo';

export const metadata: Metadata = { ...NOINDEX, title: 'Sign in' };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas p-2">
      <main className="flex flex-1 flex-col rounded-2xl border bg-background px-6">
        <header className="flex h-20 items-center"><Link href="/" aria-label="Waw home" className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Logo height={32} priority /></Link></header>
        <div className="flex flex-1 items-center justify-center pb-24"><div className="w-full max-w-sm">{children}</div></div>
      </main>
    </div>
  );
}
