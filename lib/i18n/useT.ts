'use client';

import { dictionaries } from './dict';
import { useLocale } from './locale-context';
import { translateNow } from './runtime';

/**
 * Namespaced translator. Keys within a namespace are flat (no dot-nesting) —
 * e.g. useT('tasks') then t('emptyStateTitle'). Missing keys fall back to
 * the key itself so a forgotten translation is visible, not blank.
 */
export function useT(namespace: string) {
  // Subscribing to the locale makes every component re-render when the language changes.
  useLocale();
  const ns = (dictionaries.en as Record<string, Record<string, string>>)[namespace] ?? {};
  return (key: string): string => translateNow(ns[key] ?? key);
}
