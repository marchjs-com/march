`formatCount(n, format?, loc?)` writes a number the way a dashboard or social counter does: `1234` becomes `"1.2K"`,
`2_500_000` becomes `"2.5M"`, and small numbers stay as they are. It follows the active language (Turkish writes
`"1,2 B"`). Use it for follower counts, views, badges and any place where a long number would not fit or would be noisy.

## When to use

- Compact counters: likes, downloads, stats cards: `formatCount(views)`.
- Exact numbers with digit grouping ("1,234,567"): `formatCount(n, "full")`.
- Percentages, currency or fixed decimals: pass Intl options, `formatCount(0.256, { format: { style: "percent" }, decimals: 1 })`.
- Money in a form field or a data table cell: use the `money` / `number` pipes or `MoneyInput`.

## Parameters

- `n`: the number. Negative values work; compact mode applies from an absolute value of 1000.
- `format`: `"compact"` (default), `"full"`, or an object:
  - `"compact"`: under 1000 the number is shown whole, from 1000 on it is shortened (`1.2K`, `3.4M`) in the active locale.
  - `"full"`: every digit, grouped by the locale (`1,234,567`; in Turkish `1.234.567`).
  - `{ format, decimals }`: `format` is any `Intl.NumberFormat` options (`style`, `currency`, `notation`…); `decimals` fixes
    the number of fraction digits (default 0 when you give none, so `1234.5` shows as `1,235`).
- `loc`: a locale tag to use instead of the active one (`"en-US"`, `"de"`). It only applies to the object form; the string
  forms always follow the active locale.

## Returns

A string. It is only for display; keep the number itself for sorting and maths.

## Example

```tsx
import { formatCount } from "march/ui";

formatCount(842);                                       // "842"
formatCount(1234);                                      // "1.2K"  (Turkish locale: "1,2 B")
formatCount(1234567);                                   // "1.2M"
formatCount(1234567, "full");                           // "1,234,567"
formatCount(0.256, { format: { style: "percent" }, decimals: 1 });            // "25.6%"
formatCount(1999.5, { format: { style: "currency", currency: "USD" }, decimals: 2 }, "en-US"); // "$1,999.50"

// A stat tile in March JSX
let $views = 48200;
const Views = () => <strong>{() => formatCount($views)}</strong>;
```

## Common mistakes

- Expecting decimals in compact mode to be configurable: the string `"compact"` uses the locale's compact style; use the object
  form with `format: { notation: "compact", maximumFractionDigits: 1 }` for control.
- Passing `loc` with `"compact"` or `"full"`: it is ignored there.
- Rounding a number for a calculation with it: the result is text.
