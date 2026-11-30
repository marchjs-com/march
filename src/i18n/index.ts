// march/i18n — the full i18n toolkit (the core entry exports t, locale, setLocale, messages, missing, setFallbackLocale).
export { t, locale, setLocale, messages, loadLocale, dir, format } from "../core/i18n.ts";
export { missing, setFallbackLocale, unused, typed, tKey, removeMessages } from "../core/i18n-tools.ts";
export type { VarsOf } from "../core/i18n-tools.ts";
export { knownLocales, matchLocale, languageName, startLocale, savedLocale, saveLocale, LOCALE_KEY, type StartLocaleOptions } from "./locales.ts";
// compiler output of march build's i18n option (a template's fixed texts in the active locale)
export { _trt } from "./text.ts";
