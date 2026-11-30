`decimalMark(lang?)` returns the character a language uses between the whole and the fractional part of a number:
`"."` in English, `","` in Turkish, German or French. It asks `Intl.NumberFormat` how that language writes `1.5`, so
it is always the same mark the browser uses when it formats numbers. Without an argument it uses the page's current
March locale.

## When to use

Use it when you build number text yourself instead of with `Intl.NumberFormat`: drum text for a counter (Odometer
passes it to `drumText`), a mask for a numeric input, a parser that has to accept what people type. When you only need
to display a number, `Intl.NumberFormat(locale()).format(n)` is simpler and also handles grouping and signs.

## Parameters

- `lang` — a BCP 47 language tag (`"tr"`, `"en-US"`, `"de-CH"`). Default: `locale()` from March's i18n, the language
  of the page.

## Returns

A one-character string, usually `"."` or `","` (some locales use other characters, such as `"٫"` for Egyptian
Arabic, `ar-EG`). If the tag is invalid or the environment has no `Intl` support, it returns `"."`.

## Example

```ts
import { decimalMark } from "march/data";

decimalMark("en");   // "."
decimalMark("tr");   // ","
decimalMark();       // the page's language

// accept "12,5" on a Turkish page and "12.5" on an English one
function parseAmount(text: string): number {
  const mark = decimalMark();
  return Number(text.replace(/\s/g, "").split(mark).map((p) => p.replace(/[.,]/g, "")).join("."));
}
```

## Common mistakes

- Calling it once at start-up and caching the result: the page's language can change at run time. Call it where you
  need it (it is cheap), or inside a computed that reads `locale()`.
- Assuming the grouping separator is the "other" character: Swiss German (`de-CH`) uses an apostrophe for
  thousands. Use `Intl.NumberFormat` for full formatting.
