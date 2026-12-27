import type { Locale } from './locales';
import { localeDir, localeTag } from './locales';

type Dict = Record<string, string>;
interface Pattern { re: RegExp; to: string }

let currentLocale: Locale = 'en';
let dict: Dict = {};
let patterns: Pattern[] = [];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Turns "Done: {0}" into a regex and a replacement that keeps the translated order. */
function compile(d: Dict): Pattern[] {
  const out: Pattern[] = [];
  for (const [en, tr] of Object.entries(d)) {
    if (!/\{\d+\}/.test(en)) continue;
    const parts = en.split(/\{(\d+)\}/);
    let re = '^';
    for (let i = 0; i < parts.length; i++) re += i % 2 === 0 ? escapeRe(parts[i]) : '(.+?)';
    re += '$';
    const to = tr.replace(/\$/g, '$$$$').replace(/\{(\d+)\}/g, (_, n) => `$${Number(n) + 1}`);
    out.push({ re: new RegExp(re), to });
  }
  // Longer static text first, so "Done: {0}" wins over "{0}".
  out.sort((a, b) => b.re.source.length - a.re.source.length);
  return out;
}

export function setRuntimeLocale(locale: Locale, d: Dict) {
  currentLocale = locale;
  dict = d;
  patterns = compile(d);
}

/** Translates one string with the loaded dictionary, keeping surrounding whitespace. */
export function translateNow(text: string): string {
  if (!text) return text;
  const m = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const lead = m?.[1] ?? '';
  const core = m?.[2] ?? text;
  const trail = m?.[3] ?? '';
  if (!core) return text;
  const norm = core.replace(/\s+/g, ' ');
  const exact = dict[norm];
  if (exact !== undefined) return lead + exact + trail;
  for (const p of patterns) {
    if (p.re.test(norm)) return lead + norm.replace(p.re, p.to) + trail;
  }
  return text;
}

export const getRuntimeLocale = (): Locale => currentLocale;
export const currentLocaleTag = (): string => localeTag(currentLocale);
export const currentLocaleDir = (): 'ltr' | 'rtl' => localeDir(currentLocale);
