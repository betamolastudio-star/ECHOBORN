import { IT } from './it.ts';

/**
 * Localisation, gettext style: the English text is the key. `L('Pause')` returns the
 * Italian entry when the locale is Italian, and falls back to the English source when
 * an entry is missing, so the game never shows a key or an empty string.
 *
 * Text produced inside the simulation (objectives, signs, hints) is marked with `N()`
 * (see mark.ts) and translated by the UI at display time. A test scans the sources for
 * every `L('…')` / `N('…')` literal and fails if the Italian catalogue misses one.
 */
export type Locale = 'en' | 'it';
export const LOCALES: readonly Locale[] = ['en', 'it'];
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', it: 'Italiano' };

const CATALOGUES: Record<Locale, Readonly<Record<string, string>>> = { en: {}, it: IT };

let current: Locale = 'en';

export function setLocale(l: Locale): void {
  current = l;
  if (typeof document !== 'undefined') document.documentElement.lang = l;
}

export function getLocale(): Locale {
  return current;
}

/** Translates `src` and fills `{name}` placeholders; unknown placeholders are left as they are (e.g. key prompts). */
export function L(src: string, params?: Record<string, string | number>): string {
  let s = CATALOGUES[current][src] ?? src;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
  return s;
}

/** Same as L for text that may be empty or already translated (null-safe). */
export const Lmaybe = (src: string | null | undefined): string | null => (src ? L(src) : null);

/**
 * Picks the language: an explicit choice in the save wins, then the CrazyGames locale
 * (`user.systemInfo.locale`), then the browser language, then English.
 */
export function resolveLocale(saved: string | null | undefined, platform: string | null | undefined, browser: string | null | undefined): Locale {
  const pick = (v: string | null | undefined): Locale | null => {
    if (!v) return null;
    const code = v.toLowerCase().slice(0, 2);
    return (LOCALES as readonly string[]).includes(code) ? (code as Locale) : null;
  };
  if (saved === 'en' || saved === 'it') return saved;
  return pick(platform) ?? pick(browser) ?? 'en';
}

/** Raw access for tests. */
export const catalogue = (l: Locale): Readonly<Record<string, string>> => CATALOGUES[l];
