`LOCALE_KEY` is the string `"march-locale"`: the `localStorage` key under which a chosen language is remembered. It
is the default key of `savedLocale`, `saveLocale`, `startLocale` and `LanguagePicker`, so all of them read and write
the same place without you passing anything.

## When to use

- You read or clear the remembered language yourself (a "reset preferences" button, a test) and want the same key the
  library uses: pass `LOCALE_KEY` instead of typing the string.
- You need a separate memory, for example two apps on one origin: give `persist="my-app-locale"` to the picker and the
  same key to `savedLocale` and `saveLocale`. `LOCALE_KEY` stays the default for everything that does not name a key.

## Value

A constant string, `"march-locale"`. The stored value is a plain locale code such as `"tr"` or `"en-GB"`.

## Example

```ts
import { LOCALE_KEY, savedLocale, startLocale } from "march/i18n";

// a "reset preferences" button: forget the remembered language, then start again
function resetLanguage() {
  try { localStorage.removeItem(LOCALE_KEY); } catch { /* storage blocked: nothing was saved anyway */ }
  console.log(savedLocale());            // null
  return startLocale();                  // browser language, or the default
}

// two apps on one origin keep separate choices
const KEY = "billing-locale";
await startLocale({ persist: KEY });
```

## Common mistakes

- Using `LOCALE_KEY` for `savedLocale` but a custom `persist` key on the picker: they then look at different places and
  the remembered language is never found. Use one key for all of them.
- Storing something else under it: `startLocale` treats the value as a locale code and ignores it when it matches
  nothing available, so a wrong value silently falls back to detection.
- Calling `localStorage` directly without `try`: private mode and blocked cookies can throw; `savedLocale` and
  `saveLocale` already guard for that.
