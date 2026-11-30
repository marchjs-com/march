`drumText(n, digits, decimals, mark = ".")` turns a number into the text an Odometer shows on its drums: exactly
`digits` integer characters with leading zeros, then (when `decimals > 0`) the decimal `mark` and `decimals` fraction
characters. It behaves like a mechanical counter, not like number formatting: high digits that do not fit are
dropped (the counter rolled over), and the fraction is truncated, never rounded up.

## When to use

Odometer calls it for you. Use it yourself when you draw a counter of your own (a canvas, an SVG, a printed receipt)
and want it to read exactly like an Odometer next to it, or when you test what an Odometer will show. For normal
number display use `Intl.NumberFormat`, which rounds, groups thousands and handles signs.

## Parameters

- `n` — the number. Its absolute value is used: the sign is not a drum (Odometer draws "−" separately). A non-number
  counts as 0.
- `digits` — how many integer drums. The integer part is taken modulo `10 ** digits` and padded with zeros.
- `decimals` — how many fraction drums; `0` for none.
- `mark` — the decimal mark between them. Default `"."`; pass `decimalMark()` for the page's language.

## Returns

A string of length `digits` (plus `1 + decimals` when there are decimals). Only digits and the mark; no grouping, no
sign.

## Example

```ts
import { drumText, decimalMark } from "march/data";

drumText(1234.56, 6, 1);          // "001234.5"  (truncated, not rounded)
drumText(1234567, 6, 0);          // "234567"    (rolled over past six drums)
drumText(-42.99, 4, 2, ",");      // "0042,99"   (no sign)
drumText(9.999, 3, 2);            // "009.99"

// a receipt line that matches the on-screen counter, in the page's language
const line = `Meter: ${drumText(reading, 6, 1, decimalMark())} kWh`;
```

## Common mistakes

- Expecting rounding (`9.96` → `"10.0"`): a drum shows a tenth only once it has passed, so you get `"9.9"`.
- Using it for prices or totals people read as amounts: it drops high digits silently and shows no sign.
- Forgetting the mark: with `decimals > 0` the default is `"."` whatever the page's language.
