`formatSpeed(kbps)` turns a bandwidth in kilobits per second into the short text the NetworkThrottle panel shows next to
its gauge and sliders: `"400 kb/s"`, `"1.4 Mb/s"`, `"30 Mb/s"` or `"∞"` for "no limit". Use it when you show a
`NetProfile`'s `down` or `up` yourself and want the same style.

## Parameters

- `kbps` — a number in kbit/s (the unit of `NetProfile.down` and `.up`), or `null` / `undefined`.

## Returns

A string:

| Input | Result |
|---|---|
| `null`, `undefined`, `0` or negative | `"∞"` (no limit) |
| below 1000 | rounded, `kb/s`: `450` → `"450 kb/s"` |
| 1000 to 9999 | megabits with one decimal: `1440` → `"1.4 Mb/s"` |
| 10 000 and above | megabits, no decimals: `30000` → `"30 Mb/s"` |

Note the units are bits, not bytes (`kb/s`, `Mb/s`), as network speeds are quoted. The text is not translated.

## Example

```tsx
import { getThrottle, formatSpeed } from "march/ui";

function Speeds() {
  const net = getThrottle();
  // "↓ 400 kb/s  ↑ 400 kb/s" on Slow 3G, "↓ ∞  ↑ ∞" with no limit
  return <small>↓ {formatSpeed(net.down)} ↑ {formatSpeed(net.up)}</small>;
}
```

## Common mistakes

- Passing bytes per second or megabits: the function expects kilobits per second.
- Expecting a thousands separator or a locale format: the output is plain and always uses a dot as the decimal point.
