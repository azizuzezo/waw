import { LANGUAGES } from '@/lib/ai/languages';

/** English, Indonesian, and the 22 scheduled languages of India. */
export type Locale = 'en' | 'id' | Exclude<(typeof LANGUAGES)[number]['code'], 'en-IN'>;

export interface LocaleInfo {
  code: Locale;
  /** English name, used in the picker's search and aria labels. */
  name: string;
  /** The language's own name, shown in the picker. */
  own: string;
  dir: 'ltr' | 'rtl';
}

const RTL = new Set<string>(['ur-IN', 'ks-IN']);

export const ENGLISH_LOCALE: LocaleInfo = { code: 'en', name: 'English', own: 'English', dir: 'ltr' };
export const INDONESIAN_LOCALE: LocaleInfo = { code: 'id', name: 'Bahasa Indonesia', own: 'Bahasa Indonesia', dir: 'ltr' };

export const INDIAN_LOCALES: LocaleInfo[] = LANGUAGES
  .filter((l) => l.code !== 'en-IN')
  .map((l) => ({ code: l.code as Locale, name: l.name, own: l.own, dir: RTL.has(l.code) ? 'rtl' : 'ltr' }));

export const ALL_LOCALES: LocaleInfo[] = [ENGLISH_LOCALE, INDONESIAN_LOCALE, ...INDIAN_LOCALES];

/** The three choices in the picker: English, Indonesian, and India (all its languages). */
export const LOCALE_GROUPS = [
  { id: 'en', label: 'English', locales: [ENGLISH_LOCALE] },
  { id: 'id', label: 'Bahasa Indonesia', locales: [INDONESIAN_LOCALE] },
  { id: 'india', label: 'India', locales: INDIAN_LOCALES },
] as const;

export const isLocale = (value: unknown): value is Locale =>
  typeof value === 'string' && ALL_LOCALES.some((l) => l.code === value);

export const localeInfo = (code: Locale): LocaleInfo =>
  ALL_LOCALES.find((l) => l.code === code) ?? ENGLISH_LOCALE;

export const localeDir = (code: Locale): 'ltr' | 'rtl' => localeInfo(code).dir;

/** BCP 47 tag for Intl date and number formatting. */
export const localeTag = (code: Locale): string =>
  code === 'en' ? 'en-GB' : code === 'id' ? 'id-ID' : code === 'od-IN' ? 'or-IN' : code;

/** English name of the language, for prompts that ask a model to answer in it. */
export const localePromptName = (code: Locale): string =>
  code === 'id' ? 'Indonesian (Bahasa Indonesia)' : localeInfo(code).name;
