import { cn } from '@/lib/utils';

/** What a page says when there is nothing in it yet. */
export function EmptyState({ title, description, action, className }: { title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('tone-fog flex min-h-64 flex-col items-start justify-end rounded-3xl p-6 sm:rounded-4xl sm:p-8', className)}>
      <h3 className="display max-w-xl text-3xl sm:text-4xl">{title}</h3>
      {description && <p className="mt-3 max-w-lg text-[17px] leading-snug text-muted-foreground">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
