'use client';

import { useThemeSwitch } from '@/components/ui/theme-toggle';

const STARS = [[6, 34, 3], [13, 62, 2], [21, 22, 2], [29, 48, 3], [38, 30, 2], [46, 66, 2], [54, 18, 3], [61, 52, 2], [68, 28, 2], [88, 20, 3], [93, 58, 2], [82, 74, 2]];

/** The sun over the last screen, or the moon. Pressing it changes the theme of the whole page. */
export function DuskSky() {
  const { isDark, toggle } = useThemeSwitch();
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-[22rem] sm:h-[28rem]">
      <div aria-hidden className="landing-stars absolute inset-0">
        {STARS.map(([x, y, size]) => <span key={x} className="absolute rounded-full bg-white/80" style={{ left: `${x}%`, top: `${y}%`, width: size, height: size }} />)}
      </div>
      <button
        type="button" onClick={(e) => toggle(e.currentTarget)}
        aria-label={isDark ? 'Bring the sun back: use light theme' : 'Let the sun go down: use dark theme'}
        className="landing-orb pointer-events-auto absolute right-[12%] top-[38%] h-28 w-28 overflow-hidden rounded-full transition-transform duration-300 hover:scale-105 active:scale-95 sm:h-40 sm:w-40"
      >
        <span aria-hidden className="landing-orb-shade absolute left-[22%] top-[24%] h-[24%] w-[24%] rounded-full" />
        <span aria-hidden className="landing-orb-shade absolute left-[56%] top-[48%] h-[16%] w-[16%] rounded-full" />
        <span aria-hidden className="landing-orb-shade absolute left-[34%] top-[66%] h-[12%] w-[12%] rounded-full" />
      </button>
    </div>
  );
}
