`clockText(sec, hours?)` is the clock text of a player: `"1:23"` for a time under one hour, `"1:02:03"` from one hour on. `TimeDisplay` and `Seekbar` use it, so your own labels match them.

## When to use

- A custom time label next to a seekbar, in a tooltip or a list row.
- Forcing hours so every time in a list has the same shape (`"0:09:30"`, `"1:02:03"`).
- For a transcript timestamp that never rounds up, use `stamp()`.

## Parameters

- `sec`: seconds. Fractions are rounded to the nearest second; negative or not-a-number values count as 0.
- `hours`: `true` to always write the hour part. By default hours appear only when the time needs them.

## Returns

A string. Without `hours`: `"m:ss"` or `"h:mm:ss"`; with `hours`: always `"h:mm:ss"`, so `clockText(570, true)` is `"0:09:30"`. Compared with `stamp()`, it rounds to the nearest second instead of cutting.

## Example

```tsx
import { clockText } from "march/player";

clockText(83); // "1:23"
clockText(3723); // "1:02:03"
clockText(570, true); // "0:09:30"

export const Row = (p: { title: string; length: number }) => (
  <li>{p.title} <small>{clockText(p.length, true)}</small></li>
);
```

## Common mistakes

- Mixing it with `stamp()` in one list: one rounds, the other cuts, so a time can differ by a second.
- Passing milliseconds: the unit is seconds.
