`normHeading(deg)` brings any angle in degrees back into one turn, `0` up to (but not including) `360`. Sensors and
maths often produce headings like `-90` or `725`; people expect `270` and `5`. Unlike the `%` operator in JavaScript,
which keeps the sign (`-90 % 360` is `-90`), `normHeading` always returns a positive angle.

## When to use

Use it whenever you show or compare a heading: a "045° NE" label, a table column, a check like "is the wind from the
west half". Compass uses it for its readout and spoken value. Do not use it on a value you animate: a needle that goes
from 359 to 1 would spin backwards. Keep animated values continuous with `unwrap` and normalise only for display.

## Parameters

- `deg` — an angle in degrees, any finite number (negative, above 360, fractional).

## Returns

A number `r` with `0 <= r < 360` that points the same way as `deg`. Fractions are kept: `normHeading(-0.5)` is
`359.5`. A non-finite input gives `NaN`.

## Example

```ts
import { normHeading } from "march/data";

normHeading(-90);   // 270
normHeading(725);   // 5
normHeading(360);   // 0

// a heading as text, three digits and a point name
const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const text = (deg: number) => {
  const h = Math.round(normHeading(deg)) % 360;
  return `${String(h).padStart(3, "0")}° ${names[Math.round(h / 45) % 8]}`;
};
text(-315);   // "045° NE"
```

## Common mistakes

- Rounding after normalising: `Math.round(normHeading(359.6))` is `360`. Round, then apply `% 360` again, as in the
  example.
- Feeding the normalised value into a spring or a Gauge needle: it takes the long way round at north.
