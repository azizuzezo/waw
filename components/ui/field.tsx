import { cn } from '@/lib/utils';

export const fieldClass =
  'w-full rounded-2xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground transition-colors hover:border-ring/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60';

export const selectClass = cn(fieldClass, 'h-11 py-2');

/** A labelled form field with an optional hint. */
export function Field({ label, htmlFor, hint, optional, className, children }: {
  label: string; htmlFor: string; hint?: string; optional?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-foreground">
        {label}{optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
      </label>
      {children}
      {hint && <p className="text-[13px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
