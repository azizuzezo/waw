import { cn } from '@/lib/utils';

/** Credit for the models Waw runs on. */
export function BuiltWithSarvam({ className }: { className?: string }) {
  return (
    <a href="https://www.sarvam.ai" target="_blank" rel="noreferrer" className={cn('inline-flex items-center gap-2 rounded text-sm text-muted-foreground hover:text-foreground', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/sarvam-logo.svg" alt="" aria-hidden className="h-4 w-4 shrink-0 dark:invert" />
      <span>Powered by <span className="font-semibold text-foreground">Sarvam</span></span>
    </a>
  );
}
