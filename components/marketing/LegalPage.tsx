'use client';

import { SiteFooter } from '@/components/landing/SiteFooter';
import { MarketingHeader } from '@/components/marketing/MarketingHeader';
import { useT } from '@/lib/i18n/useT';

/** Privacy policy and terms: numbered sections from the dictionary. */
export function LegalPage({ prefix, updated }: { prefix: 'privacy' | 'terms'; updated: string }) {
  const t = useT('marketingPages');
  const sections = Array.from({ length: 20 }, (_, i) => `${prefix}Section${i + 1}`).filter((key) => t(`${key}Title`) !== `${key}Title`);
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <MarketingHeader />
      <main className="mx-auto w-full max-w-[92rem] flex-1 px-4 pb-24 pt-10 sm:px-8 sm:pt-16">
        <h1 className="text-5xl display sm:text-7xl lg:text-[5.5rem]">{t(`${prefix}Title`)}</h1>
        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">{t(`${prefix}Intro`)}</p>
        <p className="mt-2 text-sm text-muted-foreground">Last updated {updated}</p>
        <div className="mt-12 max-w-2xl space-y-10">
          {sections.map((key) => (
            <section key={key}>
              <h2 className="text-2xl font-extrabold tracking-[-0.035em]">{t(`${key}Title`)}</h2>
              {[1, 2, 3].map((n) => `${key}Body${n}`).filter((body) => t(body) !== body).map((body) => <p key={body} className="mt-3 leading-relaxed">{t(body)}</p>)}
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
