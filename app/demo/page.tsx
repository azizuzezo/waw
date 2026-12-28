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
        <h2 className="display mt-14 text-3xl sm:text-4xl">A resolution, in your language</h2>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted-foreground">Forty seconds in the real app: a New Year resolution becomes small habits, a first step for today and a weekly check-in, and the whole interface switches to Hindi. Bulbul reads the check-in aloud.</p>
        <video controls playsInline preload="metadata" src="/resolution.mp4" className="mt-6 aspect-video w-full rounded-3xl bg-[#10213F]" />
        <h2 className="display mt-14 text-3xl sm:text-4xl">Prism picks what to start with</h2>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted-foreground">Twenty seconds: Sarvam Prism asks how much it would hurt if each open task waited until tomorrow, puts the one with the highest chance first, and the five-minute timer turns that first step into the only thing on screen.</p>
        <video controls playsInline preload="metadata" src="/prism.mp4" className="mt-6 aspect-video w-full rounded-3xl bg-[#10213F]" />
        <Link href="/try" className="mt-8 inline-flex h-14 items-center rounded-full bg-foreground px-7 text-lg font-semibold text-background transition-transform active:scale-[0.98]">Try it yourself, no sign-in</Link>
      </main>
      <SiteFooter />
    </div>
  );
}
