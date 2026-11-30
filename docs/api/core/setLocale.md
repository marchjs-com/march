`setLocale(loc)` switches the app's language. It loads that language's messages if they are registered as a lazy pack,
sets the `locale` signal, and updates `<html lang>` and `<html dir>` so the browser, screen readers and CSS see the
change. Every `t` text and every formatting pipe that is currently on the screen updates in place: no reload, no
re-creation of components.

## When to use

- A language picker, or applying a saved preference at startup (`await setLocale(saved ?? "en")`).
- After you register a lazy pack with `loadLocale("de", () => import("./de.js"))` (from `march/i18n`): `setLocale("de")`
  downloads it the first time.
- Reading the current language: use the `locale` signal (`locale()`), not this function.
- Choosing which language is used for missing keys: `setFallbackLocale`.

## How it works

1. If a loader is registered for `loc` and no messages for `loc` exist yet, it is called and awaited, and its result (the
   module's `default` object, or the object itself) is merged into the locale's messages. A language that was already
   loaded is not fetched again.
2. `locale.set(loc)` runs. Everything that read `locale()` re-runs: `t`, `{x | date}`-style pipes, `dir`.
3. `document.documentElement` gets `lang="loc"` and `dir="rtl"` or `"ltr"`. Arabic, Hebrew, Persian, Urdu and a few other
   languages are right-to-left, decided from the part before the first `-`. Outside a browser (tests, SSR) this step is
   skipped.

The function is **async**: await it if code after it depends on the new language. If the loader throws, the promise
rejects and the language stays as it was. March does not persist the choice or detect the browser language for you
after the first load: the initial locale is the first two letters of `navigator.language`, and saving the user's
choice (localStorage, a cookie) is your code's job.

## Parameters

- `loc` (`string`): a language tag such as `"tr"` or `"pt-BR"`. A tag with no messages is accepted; texts then fall back
  to the base language, the fallback locale, and the key.

## Returns

`Promise<void>`: resolves after the locale signal and the `<html>` attributes are updated.

## Example

```tsx
import { setLocale, locale, messages } from "march";
import { loadLocale } from "march/i18n";

messages("en", { "Language": "Language" });
loadLocale("tr", () => import("./messages/tr.json"));   // downloaded on first use

function LanguagePicker() {
  const choose = async (loc: string) => {
    await setLocale(loc);                  // loads the pack if needed
    localStorage.setItem("lang", loc);     // remembering the choice is up to you
  };
  return <div>
    <button disabled={locale() === "en"} on:click={() => choose("en")}>English</button>
    <button disabled={locale() === "tr"} on:click={() => choose("tr")}>Türkçe</button>
  </div>;
}
```

## Common mistakes

- Not awaiting: the line after `setLocale("de")` still sees the old language while the pack downloads.
- Forgetting that the first language is derived from the browser: set it explicitly if your app should start in a
  language you chose.
- Expecting `setLocale` to translate texts that were stored as plain strings: only text produced by `t` or the
  compiler's i18n build, and the formatting pipes, follow the change.
