import { cn } from '@/lib/utils';

/** Credit for the models Waw runs on. */
export function BuiltWithSarvam({ className }: { className?: string }) {
  return (
    <a href="https://www.sarvam.ai" target="_blank" rel="noreferrer" className={cn('inline-flex items-center gap-2 rounded text-sm text-muted-foreground hover:text-foreground', className)}>
      <span aria-hidden className="h-2 w-2 rounded-full bg-[#E96C2F]" />
      <span>Built with <span className="font-semibold text-foreground">Sarvam</span></span>
    </a>
  );
}
