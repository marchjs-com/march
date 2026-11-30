`locale` is a **signal holding the active language** of the app, as a code such as `"en"`, `"tr"` or `"pt-BR"`. Everything
that translates text (`t`, `messages`, the compiler's i18n output) reads it, so when it changes, only the texts that are
shown update, with the page's state intact. You read it to know the language; you change it with `setLocale()`.

## When to use

- Show the current language (a language picker's selected value, `<html lang>`-style logic): `locale()`.
- Format by language: `new Intl.NumberFormat(locale()).format(n)` inside a binding re-formats when the language changes.
- Change the language: **do not** write `locale.set("de")`; call `await setLocale("de")`. It loads a lazy pack first, then
  sets the signal, and updates `<html lang>` and `<html dir>`.
- Reading the direction (left-to-right or right-to-left): the `dir` signal (from `march/i18n`).

## How it works

`locale` is created at start-up with the first two letters of `navigator.language` (so a browser in `tr-TR` starts with `"tr"`,
and `"en"` where there is no browser). It is a normal March signal: `locale()` reads and subscribes, `locale.peek()` reads
without subscribing. Because it is a signal, everything that read it (a `t` text, a date format) re-runs when it changes.

`t("key")` looks the text up in the dictionary of the current locale; if that locale has no such key it tries the base
language (`"pt-BR"` falls back to `"pt"`), then the fallback locale (default `"en"`), then shows the key itself. In
builds with the compiler's `i18n` option, the texts you write in JSX are the keys and are looked up the same way.

The `lang` and `dir` attributes of `<html>` are written by `setLocale()`, not by the signal itself. Setting the signal directly
changes texts but leaves `<html lang>` as it was.

## Type

`Sig<string>`: a function `() => string` with `peek()` and `set(v)`.

## Example

```tsx
import { locale, setLocale, messages, loadLocale, t } from "march/i18n";

messages("en", { greeting: "Hello" });
messages("tr", { greeting: "Merhaba" });
loadLocale("de", () => import("./de.js")); // loaded when first selected

function LanguageSwitch() {
  return <div>
    {/* locale() is live: the text and the selected state follow the signal */}
    <p>{t("greeting")} ({locale()})</p>
    <button on:click={() => setLocale("tr")}>Türkçe</button>
    <button on:click={() => setLocale("de")}>Deutsch</button>
  </div>;
}
```

## Common mistakes

- Calling `locale.set("de")` and then wondering why `<html lang>` and a lazy pack are missing: use `setLocale`.
- Reading `locale()` once at module top level (`const lang = locale()`): it never follows. Read it inside a binding or effect.
- Assuming a two-letter value: it can be `"pt-BR"` when set that way; compare with `locale().startsWith("pt")`.
