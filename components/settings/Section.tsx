import { Block } from '@/components/ui/block';

/** A settings block: what it is on the left, the controls on the right. */
export function Section({ title, description, children }: { title: string; description?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Block tone="fog" className="mb-3 grid grid-cols-1 gap-x-12 gap-y-5 sm:mb-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div>
        <h2 className="text-2xl font-extrabold tracking-[-0.035em]">{title}</h2>
        {description && <p className="mt-2 max-w-sm text-[15px] leading-snug text-muted-foreground">{description}</p>}
      </div>
      <div className="min-w-0 max-w-xl space-y-4">{children}</div>
    </Block>
  );
}
