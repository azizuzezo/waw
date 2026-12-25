import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type Tone = 'blue' | 'sun' | 'coral' | 'mint' | 'ink' | 'fog';

const TONES: Record<Tone, string> = {
  blue: 'tone-blue', sun: 'tone-sun', coral: 'tone-coral', mint: 'tone-mint', ink: 'tone-ink', fog: 'tone-fog',
};
export const toneClass = (tone: Tone) => TONES[tone];

/** One large area of colour. `order` staggers the entrance when a page opens. */
export function Block({ tone, order, as: Tag = 'section', className, style, children, ...props }: {
  tone: Tone; order?: number; as?: 'section' | 'div' | 'article' | 'aside' | 'li'; className?: string; style?: CSSProperties; children: ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, 'className' | 'style'>) {
  return (
    <Tag
      className={cn('relative min-w-0 overflow-hidden rounded-3xl p-5 sm:rounded-4xl sm:p-7', TONES[tone], order !== undefined && 'rise', className)}
      style={{ ...style, ...(order !== undefined && { '--i': order }) } as CSSProperties}
      {...props}
    >
      {children}
    </Tag>
  );
}

/** The W from the logo, as a line that takes the colour of its text. */
export function WMark({ className, strokeWidth = 25 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 176 152" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M18 44 L50 134 L84 44 L116 134 L160 16" />
    </svg>
  );
}
