import Link from 'next/link';
import { Block, WMark } from '@/components/ui/block';
import { LanguageMenu } from '@/components/common/LanguageMenu';

/** Sign-in and first-visit screens: the promise on the left, the form on the right. */
export function SplitScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="on-sky grid min-h-dvh grid-cols-1 grid-rows-[auto_1fr] gap-3 p-3 lg:grid-cols-[1.15fr_1fr] lg:grid-rows-1 lg:p-4">
      <Block tone="blue" as="aside" className="flex min-h-48 flex-col justify-between gap-10 lg:p-10">
        <WMark className="absolute -bottom-[14%] -right-[22%] w-[115%] max-w-none text-[color:var(--shape)]" />
        <Link href="/" aria-label="Waw home" className="relative w-fit rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><WMark className="w-14" /></Link>
        <p className="display relative max-w-[8em] text-[2.6rem] sm:text-6xl xl:text-[6rem]">The thing you keep putting off, done today.</p>
      </Block>
      <main className="relative flex justify-center px-3 pb-16 pt-6 lg:items-center lg:py-10">
        <div className="absolute right-3 top-3 lg:right-6 lg:top-6"><LanguageMenu compact /></div>
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
