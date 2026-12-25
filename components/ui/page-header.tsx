import type { ReactNode } from 'react';

/** Title row of every page: what this is on the left, what to do on the right. */
export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 sm:mb-8">
      <div className="min-w-0">
        <h1 className="display text-[2.5rem] text-foreground sm:text-[3.5rem]">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-[17px] leading-snug text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
