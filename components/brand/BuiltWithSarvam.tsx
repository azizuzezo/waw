import { cn } from '@/lib/utils';

const WORDMARK = 'url(/sarvam-wordmark.svg) center / contain no-repeat';

/**
 * Credit for the models Waw runs on. The wordmark is a mask filled with the
 * text colour, because the landing footer is dark in the light theme too.
 */
export function BuiltWithSarvam({ className }: { className?: string }) {
  return (
    <a href="https://www.sarvam.ai" target="_blank" rel="noreferrer" className={cn('inline-flex items-center gap-2 rounded text-sm text-muted-foreground hover:text-foreground', className)}>
      <span>Powered by</span>
      <span role="img" aria-label="Sarvam" className="h-4 w-[101px] shrink-0 bg-foreground" style={{ mask: WORDMARK, WebkitMask: WORDMARK }} />
    </a>
  );
}
