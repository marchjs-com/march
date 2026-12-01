// The languages an app has and the one a visitor gets: the registered locales (knownLocales), the best match for the
// browser's languages (matchLocale: tr-TR finds tr, en finds en-GB), a language's own name (languageName, from
// Intl.DisplayNames: no table of names ships), and startLocale: the remembered choice, else the browser's language,
// else a default, applied with setLocale (its lazy pack loads, <html lang dir> follows). LanguagePicker is built on it.
import { dicts, fallback, setLocale } from "../core/i18n.ts";

/** The localStorage key a chosen language is remembered under (startLocale, LanguagePicker). */
export const LOCALE_KEY = "march-locale";

/**
 * The languages the app has, as locale codes: the fallback language (the one the texts are written in, "en" unless
 * `setFallbackLocale` changed it), then every locale given messages (`messages`) or a lazy pack (`loadLocale`), in the
 * order they were registered. Reactive: a pack registered later shows up in a picker that reads it.
 */
export function knownLocales(): string[] {
  fallback.ver();
  return [...new Set([fallback.loc, ...dicts.keys(), ...fallback.packs.keys()])];
}

const base = (code: string): string => code.toLowerCase().split(/[-_]/)[0] ?? "";

/**
 * The best of `available` for the languages a person asked for (`wanted`, most wanted first, as `navigator.languages`
 * lists them): for each wanted language in turn, the same code (case does not matter), then its base language
 * ("tr-TR" → "tr"), then another region of the same language ("en" or "en-US" → "en-GB"). Null when none matches.
 */
export function matchLocale(wanted: readonly string[], available: readonly string[]): string | null {
  const low = available.map((a) => a.toLowerCase());
  for (const w of wanted) {
    const lw = w.toLowerCase(), bw = base(w);
    let i = low.indexOf(lw);
    if (i < 0) i = low.indexOf(bw);
    if (i < 0) i = low.findIndex((a) => base(a) === bw);
    if (i >= 0) return available[i] as string;
  }
  return null;
}

/**
 * The name of a language: in its own language by default (`languageName("tr")` → "Türkçe", `"ja"` → "日本語"), or in
 * another (`languageName("tr", "en")` → "Turkish"). From the browser's `Intl.DisplayNames`, first letter upper-cased
 * for that language; the code itself where the browser has no name for it.
 */
export function languageName(code: string, inLocale: string = code): string {
  try {
    const name = new Intl.DisplayNames([inLocale], { type: "language", fallback: "none" }).of(code);
    if (name && name.toLowerCase() !== code.toLowerCase()) return name.charAt(0).toLocaleUpperCase(inLocale) + name.slice(1);
  } catch { /* an unknown code or an old browser */ }
  return code;
}

/** The remembered language (null when none, or when storage is off: private mode, blocked cookies). */
export function savedLocale(key: string = LOCALE_KEY): string | null {
  try { return globalThis.localStorage?.getItem(key) ?? null; } catch { return null; }
}
/** Remember a chosen language for the next visit (nothing when storage is off). */
export function saveLocale(code: string, key: string = LOCALE_KEY): void {
  try { globalThis.localStorage?.setItem(key, code); } catch { /* storage off: the choice lasts this visit */ }
}

/** Options of startLocale. */
export interface StartLocaleOptions {
  /** The languages to choose from (default: knownLocales()). */
  available?: readonly string[] | undefined;
  /** The language when nothing matches (default "en"; it should be one of `available`). */
  default?: string | undefined;
  /** Use the browser's languages on a first visit (default true); false: the default language. */
  detect?: boolean | undefined;
  /** Remember the choice: true (default, key "march-locale"), a key of your own, or false. */
  persist?: boolean | string | undefined;
  /** A language the visit asks for itself (the code an address starts with: /en/…): it wins over the remembered one. */
  requested?: string | null | undefined;
}

/**
 * Pick and apply the language for this visit: the one the visit asks for (`requested`), else the remembered choice when it
 * is still available, else (with `detect`) the best match for the browser's languages, else `default`. It calls `setLocale`, so a lazy pack loads first and
 * `<html lang dir>` follows. Resolves with the code it applied. Call it once at start-up, before the first render if the
 * first paint should already be in that language (`await startLocale()`); LanguagePicker calls it for you.
 */
export async function startLocale(o: StartLocaleOptions = {}): Promise<string> {
  const available = o.available?.length ? o.available : knownLocales();
  const key = typeof o.persist === "string" ? o.persist : LOCALE_KEY;
  const saved = o.persist === false ? null : savedLocale(key);
  const nav = globalThis.navigator;
  const wanted = o.detect === false ? [] : nav?.languages?.length ? nav.languages : nav?.language ? [nav.language] : [];
  const code = (o.requested ? matchLocale([o.requested], available) : null) ?? (saved ? matchLocale([saved], available) : null) ?? matchLocale(wanted, available)
    ?? matchLocale([o.default ?? "en"], available) ?? o.default ?? available[0] ?? "en";
  await setLocale(code);
  return code;
}
