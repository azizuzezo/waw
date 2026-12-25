import { cn } from '@/lib/utils';

/** Credit for the models Waw runs on. */
export function BuiltWithSarvam({ className }: { className?: string }) {
  return (
    <a href="https://www.sarvam.ai" target="_blank" rel="noreferrer" className={cn('inline-flex items-center gap-2 rounded text-sm text-muted-foreground hover:text-foreground', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/sarvam-wordmark.svg" alt="" aria-hidden className="h-4 w-auto shrink-0 dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/sarvam-wordmark-white.svg" alt="" aria-hidden className="hidden h-4 w-auto shrink-0 dark:block" />
      <span>Powered by <span className="font-semibold text-foreground">Sarvam</span></span>
    </a>
  );
}
