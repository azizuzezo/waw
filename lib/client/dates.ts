'use client';

import { currentLocaleTag, translateNow } from '@/lib/i18n/runtime';

/** "Today, 14:00", "Tomorrow, 09:00", "Mon 28 Dec, 09:00". */
export function whenText(iso: string, withTime = true): string {
  // A bare day is read as local midnight; new Date() would take it as UTC.
  const at = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(at) - midnight(new Date())) / 864e5);
  const tag = currentLocaleTag();
  const day = days === 0 ? translateNow('Today') : days === 1 ? translateNow('Tomorrow') : days === -1 ? translateNow('Yesterday')
    : at.toLocaleDateString(tag, { weekday: 'short', day: 'numeric', month: 'short', ...(Math.abs(days) > 300 && { year: 'numeric' }) });
  return withTime ? `${day}, ${at.toLocaleTimeString(tag, { hour: '2-digit', minute: '2-digit', hour12: false })}` : day;
}

/** The same, inside a sentence: "due tomorrow", "due Mon 28 Dec". */
export const whenInText = (iso: string, withTime = true) => {
  const text = whenText(iso, withTime);
  for (const word of ['Today', 'Tomorrow', 'Yesterday']) {
    const translated = translateNow(word);
    if (text.startsWith(translated)) return translated.charAt(0).toLowerCase() + translated.slice(1) + text.slice(translated.length);
  }
  return text;
};

/** Whole days from today to a calendar day; negative when it has passed. */
export const daysUntil = (day: string) =>
  Math.round((Date.parse(`${day.slice(0, 10)}T00:00:00Z`) - Date.parse(`${new Date().toLocaleDateString('en-CA')}T00:00:00Z`)) / 864e5);

/** Value for a datetime-local input. */
export const toLocalInput = (at: Date) => `${at.toLocaleDateString('en-CA')}T${at.toTimeString().slice(0, 5)}`;

export const money = (amount: number, currency: string | null) => {
  try {
    return new Intl.NumberFormat(currentLocaleTag(), { style: 'currency', currency: currency || 'IDR', currencyDisplay: 'narrowSymbol', maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);
  } catch {
    return `${currency ?? ''} ${amount.toLocaleString(currentLocaleTag())}`.trim();
  }
};
