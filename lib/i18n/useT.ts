'use client';

import { dictionaries } from './dict';

/**
 * Namespaced translator. Keys within a namespace are flat (no dot-nesting) —
 * e.g. useT('tasks') then t('emptyStateTitle'). Missing keys fall back to
 * the key itself so a forgotten translation is visible, not blank.
 */
export function useT(namespace: string) {
  const ns = (dictionaries.en as Record<string, Record<string, string>>)[namespace] ?? {};
  return (key: string): string => ns[key] ?? key;
}
