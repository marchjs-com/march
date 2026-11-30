`duration(value)` converts a human-friendly time into milliseconds. It is how options such as `cache: "5m"` and
`maxAge: "1d"` are read, and you can use it for your own settings so they accept the same notation.

## Parameters and returns

- `value` — a number (returned unchanged, already milliseconds), or a string of a number plus an optional unit:
  `"500"` / `"500ms"`, `"30s"`, `"5m"`, `"1h"`, `"1d"`. Decimals work (`"1.5h"`) and spaces around or inside are tolerated
  (`"5 m"`). A number without unit means milliseconds.
- `null`, `undefined`, `""` and anything that does not match (for example `"5 minutes"`, `"abc"`) return `0`; it never
  throws.
- Returns milliseconds. Units: `ms` = 1, `s` = 1000, `m` = 60 000, `h` = 3 600 000, `d` = 86 400 000.

A `0` often means "off": `cache: 0` disables caching for that request.

## Example

```ts
import { duration } from "march/net";

duration("30s");       // 30000
duration("5m");        // 300000
duration("1.5h");      // 5400000
duration(250);         // 250
duration("2 days");    // 0  (unit not recognized: only ms, s, m, h, d)

// Accept the same notation in your own option
export function staleAfter(opts: { staleAfter?: number | string }) {
  return duration(opts.staleAfter ?? "10m");
}
```

## Common mistakes

- Writing `"5min"` or `"5 minutes"`: only `ms`, `s`, `m`, `h`, `d` are units; anything else becomes `0` silently, which
  usually disables the feature.
- Expecting `"5m"` to mean 5 months or `"5M"` to work: `m` is minutes and units are lower-case.
