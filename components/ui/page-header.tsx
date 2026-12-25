import type { ReactNode } from 'react';

/** Title row of every page: what this is on the left, what to do on the right. */
export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 sm:mb-8">
      <div className="min-w-0">
        <h1 className="display text-[2.25rem] text-foreground sm:text-[2.875rem]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-base leading-snug text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
