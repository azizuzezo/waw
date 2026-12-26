import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from '@/components/landing/SiteFooter';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata({
  title: 'Watch Waw work',
  description: 'Two minutes with the real app: a task, the legwork an agent does for it, a spoken conversation in English and Hindi, a bill and a message in Tamil.',
  path: '/demo',
});

export default function DemoPage() {
  return (
    <div className="on-sky flex min-h-dvh flex-col">
      <MarketingHeader />
      <main className="mx-auto w-full max-w-[84rem] flex-1 px-5 pb-20 pt-6 sm:px-8">
        <h1 className="display text-[2.4rem] sm:text-6xl">Watch Waw work</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">Two minutes in the real app. Only the waiting is cut. The voice telling the story is Sarvam&apos;s Bulbul, and the captions are part of the picture.</p>
        <video controls playsInline preload="metadata" poster="/shots/demo.webp" src="/demo.mp4" className="mt-8 aspect-video w-full rounded-3xl bg-[#10213F]" />
        <Link href="/try" className="mt-8 inline-flex h-14 items-center rounded-full bg-foreground px-7 text-lg font-semibold text-background transition-transform active:scale-[0.98]">Try it yourself, no sign-in</Link>
      </main>
      <SiteFooter />
    </div>
  );
}
