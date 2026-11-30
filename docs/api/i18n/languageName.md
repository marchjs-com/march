`languageName(code, inLocale?)` returns the human name of a language: `languageName("tr")` is "Türkçe",
`languageName("ja")` is "日本語", and `languageName("tr", "en")` is "Turkish". The names come from the browser's
`Intl.DisplayNames`, so March ships no table of language names and every language the browser knows has one.
`LanguagePicker` uses it for its entries.

## Parameters

- `code` — the locale code to name (`"tr"`, `"en-GB"`, `"pt-BR"`).
- `inLocale` — the language to write the name in. Default: `code` itself, which gives the language's own name (an
  endonym), the form a speaker looks for in a language list.

## Returns

A string. The browser's name with its first letter upper-cased for that language (so Turkish dotted and dotless "i"
are handled by `inLocale`'s rules). When the browser has no name for the code, or the code is not valid, or
`Intl.DisplayNames` is missing (an old browser), you get the code itself back; the function never throws.

## When to use

- Labels in a language list: the own name is best for choosing ("Deutsch"), the name in the current language helps as
  a second line ("German"); `LanguagePicker` shows both with `names="both"`.
- Not for translating UI text: this names languages only. Use `t` for your own texts.

## Example

```tsx
import { languageName, locale } from "march/i18n";

languageName("tr");            // "Türkçe"
languageName("ja");            // "日本語"
languageName("tr", "en");      // "Turkish"
languageName("xx-unknown");    // "xx-unknown"  (no name known: the code)

function Row(props: { code: string }) {
  // own name, and the name in the active language as a quieter second line
  return <div lang={props.code}>
    <strong>{languageName(props.code)}</strong>
    <small lang={locale()}>{() => languageName(props.code, locale())}</small>
  </div>;
}
```

## Common mistakes

- Expecting the same text in every browser: names come from the browser's data, so wording can differ slightly
  between engines and versions.
- Comparing the result with a fixed string in logic: it is for display; compare codes.
- Forgetting the second argument when you want the current language: the default is the language's own name, not the
  active locale.
