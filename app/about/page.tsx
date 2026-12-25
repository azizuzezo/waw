import Link from 'next/link';
import { SiteFooter } from '@/components/landing/SiteFooter';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';

export default function AboutPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <MarketingHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-10 sm:px-6 sm:pt-16">
        <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-5xl">Most things get put off because the first step is unclear.</h1>
        <div className="mt-10 max-w-2xl space-y-5 text-[17px] leading-relaxed">
          <p>The bill is somewhere in a drawer. The form needs a number you do not have. The message was read at a bad moment and never answered. None of it is hard, but each one needs a bit of sorting out before you can begin.</p>
          <p>Waw does that sorting out. It reads the paper, writes the task, suggests a first step and comes back to you at the right time, on WhatsApp if you like.</p>
          <p>It is made by one developer in Indonesia, the same person behind <a href="https://duacincin.id" target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">duacincin.id</a>. The reading, thinking and listening run on models from <a href="https://www.sarvam.ai" target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">Sarvam AI</a>. The code is <a href="https://github.com/azizuzezo/waw" target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">public on GitHub</a>.</p>
          <p>Waw is young, so some corners are still rough. If you hit one, <Link href="/contact" className="font-semibold text-primary hover:underline">say so</Link>.</p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
