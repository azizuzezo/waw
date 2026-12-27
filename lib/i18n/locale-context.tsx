'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isLocale, localeTag, type Locale } from './locales';
import { setRuntimeLocale } from './runtime';
import { applyDictionary, startTranslator, stopTranslator } from './dom-translate';

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /** False while the dictionary for the chosen language is still loading. */
  ready: boolean;
  /** Bumped whenever the dictionary changes, so translators re-render. */
  version: number;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

const STORAGE_KEY = 'waw.locale';
const cache = new Map<Locale, Record<string, string>>();

async function loadDictionary(locale: Locale): Promise<Record<string, string>> {
  if (locale === 'en') return {};
  const hit = cache.get(locale);
  if (hit) return hit;
  const res = await fetch(`/i18n/${locale}.json`, { cache: 'force-cache' });
  if (!res.ok) throw new Error(`No dictionary for ${locale}`);
  const dict = (await res.json()) as Record<string, string>;
  cache.set(locale, dict);
  return dict;
}

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('en');
  const [ready, setReady] = useState(true);
  const [version, setVersion] = useState(0);
  const first = useRef(true);

  // Read the saved choice after hydration, so the server HTML stays English.
  useEffect(() => {
    startTranslator();
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && isLocale(saved) && saved !== 'en') setLocaleState(saved);
    return () => stopTranslator();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const root = document.documentElement;
    root.lang = locale;
    // The layout is built left to right; RTL scripts (Urdu, Kashmiri) still read
    // right to left inside their own text boxes through the browser's bidi rules.
    root.dir = 'ltr';
    if (!first.current) window.localStorage.setItem(STORAGE_KEY, locale);
    first.current = false;
    document.cookie = `waw_locale=${locale}; path=/; max-age=31536000; samesite=lax`;

    if (locale === 'en') {
      setRuntimeLocale('en', {});
      applyDictionary();
      setReady(true);
      setVersion((v) => v + 1);
      return;
    }

    setReady(false);
    loadDictionary(locale)
      .then((dict) => {
        if (cancelled) return;
        setRuntimeLocale(locale, dict);
        applyDictionary();
        setReady(true);
        setVersion((v) => v + 1);
      })
      .catch(() => {
        if (cancelled) return;
        // A missing dictionary should never leave the page stuck: stay on English.
        setRuntimeLocale('en', {});
        applyDictionary();
        setReady(true);
        setVersion((v) => v + 1);
      });
    return () => { cancelled = true; };
  }, [locale]);

  const setLocale = useCallback((next: Locale) => setLocaleState(next), []);
  const value = useMemo(() => ({ locale, setLocale, ready, version }), [locale, setLocale, ready, version]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be used within LocaleProvider');
  return ctx;
}

/** BCP 47 tag for Intl formatting; subscribing makes the component re-render on a language change. */
export function useLocaleTag() {
  return localeTag(useLocale().locale);
}
