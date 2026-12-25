'use client';

import { ThemeProvider, useTheme } from 'next-themes';
import { Toaster } from 'sonner';
import { LogoutOverlay } from '@/components/layout/LogoutOverlay';
import { LocaleProvider } from '@/lib/i18n/locale-context';

/** Toasts follow the theme; colour alone never carries the message. */
function Toasts() {
  const { resolvedTheme } = useTheme();
  return <Toaster position="bottom-right" theme={resolvedTheme === 'dark' ? 'dark' : 'light'} closeButton />;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
      <LocaleProvider>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Toasts />
          <LogoutOverlay />
        </ThemeProvider>
      </LocaleProvider>
  );
}

