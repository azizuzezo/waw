'use client';

import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';

const never = () => () => {};

/**
 * The theme and a way to flip it. The theme is only known in the browser, so
 * `mounted` stays false during SSR and hydration.
 */
export function useThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const isDark = mounted && resolvedTheme === 'dark';
  const next = isDark ? 'light' : 'dark';

  /** With `from`, the new theme spreads over the page out of that element. */
  const toggle = (from?: Element) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!from || calm || !document.startViewTransition) return setTheme(next);

    const root = document.documentElement;
    const box = from.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    root.dataset.themeWipe = '';
    const transition = document.startViewTransition(() => {
      flushSync(() => setTheme(next));
      // The new picture is taken right after this, so the class cannot wait for an effect.
      root.classList.remove('light', 'dark');
      root.classList.add(next);
    });
    transition.ready.then(
      () => root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
        { duration: 650, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
      ),
      () => {}, // skipped, for example in a hidden tab: the theme has changed anyway
    );
    transition.finished.finally(() => { delete root.dataset.themeWipe; });
  };

  return { mounted, isDark, toggle };
}

/** Light/dark toggle. `wipe` spreads the new theme out from the button. */
export function ThemeToggle({ className, wipe = false }: { className?: string; wipe?: boolean }) {
  const { mounted, isDark, toggle } = useThemeSwitch();

  return (
    <button
      type="button"
      onClick={(e) => toggle(wipe ? e.currentTarget : undefined)}
      aria-label={isDark ? 'Use light theme' : 'Use dark theme'}
      title={isDark ? 'Light theme' : 'Dark theme'}
      className={cn(
        'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
        'text-foreground transition-all duration-150 active:scale-95',
        'hover:bg-accent',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        className
      )}
    >
      {mounted ? (
        isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />
      ) : (
        <span className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}
