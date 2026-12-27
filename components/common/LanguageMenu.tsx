'use client';

import { Check, Globe } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useLocale } from '@/lib/i18n/locale-context';
import { INDIAN_LOCALES, localeInfo, type Locale } from '@/lib/i18n/locales';
import { cn } from '@/lib/utils';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The language picker: English, Bahasa Indonesia, and India with all 22 of its languages. */
export function LanguageMenu({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { locale, setLocale } = useLocale();
  const current = localeInfo(locale);
  const pick = (code: Locale) => setLocale(code);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-language-menu
          aria-label={`Language: ${current.own}`}
          title={compact ? current.own : undefined}
          className={cn(
            'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full text-foreground transition-colors hover:bg-accent',
            compact ? 'w-11' : 'px-4 text-sm font-semibold',
            FOCUS,
            className,
          )}
        >
          <Globe className="h-5 w-5" aria-hidden />
          {!compact && <span className="max-w-40 truncate" translate="no">{current.own}</span>}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[70vh] w-64 overflow-y-auto">
        <DropdownMenuLabel>Language</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => pick('en')}>
          <span className="flex-1" translate="no">English</span>
          {locale === 'en' && <Check className="h-4 w-4 text-primary" aria-hidden />}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => pick('id')}>
          <span className="flex-1" translate="no">Bahasa Indonesia</span>
          {locale === 'id' && <Check className="h-4 w-4 text-primary" aria-hidden />}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <span className="flex-1" translate="no">India</span>
            {INDIAN_LOCALES.some((l) => l.code === locale) && <Check className="mr-1 h-4 w-4 text-primary" aria-hidden />}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="max-h-[70vh] w-60 overflow-y-auto">
            {INDIAN_LOCALES.map((l) => (
              <DropdownMenuItem key={l.code} onSelect={() => pick(l.code)}>
                <span className="flex-1" lang={l.code} dir={l.dir} translate="no">{l.own}</span>
                {locale === l.code && <Check className="h-4 w-4 text-primary" aria-hidden />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The same choice as a full settings section, with every Indian language visible at once. */
export function LanguageSettings() {
  const { locale, setLocale } = useLocale();
  const pick = (code: Locale) => setLocale(code);
  const item = (code: Locale, own: string, dir: 'ltr' | 'rtl' = 'ltr') => (
    <button
      key={code}
      type="button"
      onClick={() => pick(code)}
      aria-pressed={locale === code}
      className={cn(
        'flex h-11 items-center justify-between gap-2 rounded-2xl px-4 text-left text-[15px] font-semibold transition-colors',
        locale === code ? 'bg-foreground text-background' : 'bg-secondary hover:bg-accent',
        FOCUS,
      )}
    >
      <span lang={code} dir={dir} translate="no">{own}</span>
      {locale === code && <Check className="h-4 w-4 shrink-0" aria-hidden />}
    </button>
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-semibold text-muted-foreground" translate="no">English</p>
        <div className="grid gap-2 sm:grid-cols-2">{item('en', 'English')}</div>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold text-muted-foreground" translate="no">Bahasa Indonesia</p>
        <div className="grid gap-2 sm:grid-cols-2">{item('id', 'Bahasa Indonesia')}</div>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold text-muted-foreground" translate="no">India</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {INDIAN_LOCALES.map((l) => item(l.code, l.own, l.dir))}
        </div>
      </div>
    </div>
  );
}
