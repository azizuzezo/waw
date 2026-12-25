import Image from 'next/image';
import { cn } from '@/lib/utils';

interface LogoProps {
  /** 'wordmark' shows the full Waw lockup; 'icon' shows just the Waw mark. */
  variant?: 'wordmark' | 'icon';
  /** Rendered height in px; width scales to the logo's aspect ratio. */
  height?: number;
  className?: string;
  priority?: boolean;
}

// Trimmed asset aspect ratios (width / height)
const WORDMARK_RATIO = 454 / 156;
const ICON_RATIO = 1;

export function Logo({ variant = 'wordmark', height = 30, className, priority }: LogoProps) {
  if (variant === 'icon') {
    const width = Math.round(height * ICON_RATIO);
    return (
      <Image
        src="/logo-icon.svg"
        alt="Waw"
        width={width}
        height={height}
        priority={priority}
        className={cn('object-contain', className)}
      />
    );
  }

  const width = Math.round(height * WORDMARK_RATIO);
  return (
    <svg
      role="img"
      aria-label="Waw"
      viewBox="0 0 454 156"
      width={width}
      height={height}
      fill="none"
      stroke="currentColor"
      strokeWidth={24}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('text-[#172554] dark:text-[#F8FAFC]', className)}
    >
      <g transform="translate(-4 18)">
        <path d="M16 34 L46 126 L78 34 L110 126 L140 34" />
        <circle cx="214" cy="80" r="46" />
        <path d="M260 34 L260 126" />
        <path d="M300 34 L332 126 L366 34 L398 126 L446 -6" />
      </g>
    </svg>
  );
}

export default Logo;
