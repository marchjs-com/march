`upper(s, loc?)` converts a string to upper case following a language's rules, not just the English ones. In Turkish
`i` becomes `İ` and `ı` becomes `I`; plain `toUpperCase()` would give `I` for `i` and corrupt the word. Masks use it for
the `A` token ("a letter, in capitals") and for `text({ case: "upper" })`.

## When to use

- Capitalising text you show or store next to a mask, with the same rules the mask used: `upper(name, "tr")`.
- Writing your own token whose `transform` should follow the field's language (see `TOKENS`).
- Use the plain `String.prototype.toUpperCase()` when the text is a code or identifier that must not depend on a
  language.

## Parameters

- `s` — the string to convert.
- `loc` — a locale tag such as `"tr"` or `"de"`. Optional. When omitted the browser's own default locale is used, not
  March's app locale: masks pass the app locale explicitly, so pass it yourself when you want the same result.

## Returns

The upper-case string. If the locale tag is invalid the function falls back to `toUpperCase()` instead of throwing.

## Example

```ts
import { upper, lower, pattern } from "march/mask";

upper("istanbul", "tr");   // "İSTANBUL"
upper("istanbul", "en");   // "ISTANBUL"
lower("DIYARBAKIR", "tr"); // "diyarbakır"

// A custom token that follows the field's language:
const plate = pattern("99 AAA 999", {
  locale: "tr",
  tokens: { A: { test: /^\p{L}$/u, transform: (c, loc) => upper(c, loc) } },
});
```

## Common mistakes

- Comparing `upper(a, "tr")` with `upper(a, "en")` results: they differ for `i` / `ı` on purpose.
- Assuming the app locale is used when `loc` is left out: it is the browser default.
