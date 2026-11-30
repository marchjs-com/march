`numberSeparators(locale)` returns the two separators a language writes numbers with: the decimal one and the thousands
(group) one. Turkish gives `{ dec: ",", grp: "." }`, English `{ dec: ".", grp: "," }`. The `number()` mask uses it to
show and read numbers; you can use it to print a hint ("use , for decimals") or parse numbers yourself.

## When to use

- Telling the person which decimal key to use, or building a custom number field next to the mask.
- Not for formatting a number: use `Intl.NumberFormat` or `formatMask(value, number({ locale }))`.

## Parameters

- `loc` — a locale tag (`"tr"`, `"de-CH"`, `"en"`).

## Returns

`{ dec, grp }`, found by formatting 12345.6 with `Intl.NumberFormat`. The group separator can be a no-break or narrow
space in some languages (French, Polish), not a visible dot or comma. If the locale is not known the defaults `.` and `,`
are returned. Results are cached per locale.

## Example

```ts
import { numberSeparators } from "march/mask";

numberSeparators("tr");   // { dec: ",", grp: "." }
numberSeparators("en");   // { dec: ".", grp: "," }
numberSeparators("fr");   // { dec: ",", grp: " " }: a narrow no-break space

const { dec } = numberSeparators(document.documentElement.lang || "en");
const hint = `Write decimals with "${dec}"`;
```

## Common mistakes

- Comparing `grp` with a normal space: in some languages it is a no-break space character.
- Treating the object as live: it is cached; a new call with the same locale returns the same values.
