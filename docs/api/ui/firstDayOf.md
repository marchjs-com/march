`firstDayOf(locale)` returns which weekday a calendar week **starts on** in a given language or region, as a number:
`0` Sunday, `1` Monday … `6` Saturday. Turkey, Germany and most of Europe start on Monday (`1`), the United States on
Sunday (`0`), and some Middle-Eastern countries on Saturday (`6`). Calendar, DatePicker and the Scheduler use it so a
week looks the way people in that locale expect.

## When to use

- Building your own week or month grid: pass the result to `dayGridKey` and to your row logic as `firstDay`.
- Letting a locale decide: `firstDayOf(locale())`. Letting the app decide: just write the number you want.
- Weekday names: format them with `Intl.DateTimeFormat`; this function only gives the starting index.

## Parameters

- `loc`: a BCP 47 language tag such as `"tr"`, `"en-US"`, `"de-DE"`, `"ar-EG"`. Region matters: `"en-US"` starts on Sunday,
  `"en-GB"` on Monday.

## Returns

A number from 0 to 6 (0 = Sunday). It uses the browser's own week information (`Intl.Locale` `getWeekInfo()` or `weekInfo`).
If the browser has none (older engines) or the tag is invalid, it falls back to **Monday (1)**. Note that a language
without a region (`"en"`) follows the browser's guess for that language, which may not match your users' country; pass the
full tag when you know it.

## Example

```ts
import { firstDayOf } from "march/ui";

firstDayOf("tr");      // 1 (Monday)
firstDayOf("en-US");   // 0 (Sunday)
firstDayOf("ar-EG");   // 6 (Saturday)
firstDayOf("??");      // 1: invalid tag, falls back to Monday

// Order weekday columns starting at the locale's first day
const first = firstDayOf("tr");
const order = Array.from({ length: 7 }, (_, i) => (first + i) % 7);   // [1, 2, 3, 4, 5, 6, 0]
```

## Common mistakes

- Treating the result as 1 to 7 (the ISO Monday = 1 … Sunday = 7 scheme): here Sunday is 0, which matches `Date.getDay()`.
- Passing a language name such as `"Turkish"`: it must be a language tag.
- Calling it for every cell of a grid; call once and reuse the number.
