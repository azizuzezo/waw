import { cn } from '@/lib/utils';

/** "Built with Sarvam" credit, linking to the AI platform Waw runs on. */
export function BuiltWithSarvam({ className }: { className?: string }) {
  return (
    <a
      href="https://www.sarvam.ai"
      target="_blank"
      rel="noreferrer"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-500 transition-colors hover:border-neutral-300 hover:text-neutral-800',
        className,
      )}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#E96C2F]" />
      <span>Built with <span className="font-semibold text-neutral-800">Sarvam</span></span>
    </a>
  );
}
