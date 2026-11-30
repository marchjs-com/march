`niceStep` picks a tidy interval for an axis. If a value range of 0 to 94 should have about five ticks, the raw step is 18.8,
which no one wants to read; `niceStep` rounds it to 20, a step of the "nice" family 1, 2 or 5 times a power of ten.

## When to use

- You are placing your own ticks, grid lines or histogram bins and need a human-friendly step: `niceStep`.
- You want the finished tick values and a rounded-out domain: **niceTicks**. A scale's ticks: `scale.ticks()`.

## How it works

`raw = |span| / count`. The result is `1`, `2`, `5` or `10` times a power of ten, picked by the mantissa `f` of `raw`:
`f >= 7.5` → 10, `f >= 3.5` → 5, `f >= 1.5` → 2, otherwise 1. So the step is the nice number closest in feel to the raw
one, not necessarily smaller or larger, and the number of intervals is "about" `count`, not exactly. The result is rounded to
12 significant digits to avoid floating point noise like `0.30000000000000004`. A span of 0 (or not finite) returns `1`.

## Parameters

- `span` — the size of the range (max - min); the sign is ignored.
- `count` — wanted number of intervals (default 5; values below 1 count as 1).

## Returns

A positive number.

## Example

```ts
import { niceStep } from "march/charts";

niceStep(94, 5);   // 20  (raw 18.8)
niceStep(1, 5);    // 0.2
niceStep(7300, 4); // 2000 (raw 1825)
niceStep(0);       // 1

// Grid lines every nice step through a range
const [min, max] = [3, 94];
const step = niceStep(max - min, 6);
const first = Math.ceil(min / step) * step;
const lines: number[] = [];
for (let v = first; v <= max; v += step) lines.push(v);
```

## Common mistakes

- Expecting exactly `count` intervals.
- Using it for time: days, hours and months are not powers of ten; use `timeTicks` / `scaleTime`.
