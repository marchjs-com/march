`dialStep(span, count)` picks the step between the major ticks of a dial. It returns a "round" step (1, 2, 2.5 or 5
times a power of ten) that gives about `count` steps over the scale and, whenever it can, divides the scale exactly so
the last major tick sits on the scale's end. This is what Gauge uses when you do not pass `ticks.step`.

## When to use

It is a building block of Gauge, exported for people who draw their own dial or scale and want the same ticks as the
built-in instruments. In app code you rarely call it: give Gauge `ticks={{ step }}` or nothing at all. For chart axes,
the charts have their own nice-number logic, which only rounds and does not try to end on the scale's end.

## Parameters

- `span` — the length of the scale (`max - min`). The sign is ignored; `0` is treated as `1`.
- `count` — how many steps you would like, roughly (Gauge asks for 6 on a half dial, 10 on a 270° dial, 12 on a full
  circle and 8 on a tachometer).

## Returns

A positive number. Among the round candidates near `span / count`, those that divide `span` into a whole number of
steps between `count × 0.5` and `count × 1.6` are preferred, and the one whose step count is closest to `count` wins.
If none divides the span exactly, the candidate closest to `span / count` is returned.

## Example

```ts
import { dialStep } from "march/data";

dialStep(100, 10);   // 10   → 0, 10, 20 … 100
dialStep(240, 10);   // 20   → 12 steps that end on 240 (24 would not be round)
dialStep(8000, 8);   // 1000 → a tachometer's 0 … 8
dialStep(1000, 12);  // 100

// ticks for your own scale
const step = dialStep(max - min, 8);
const majors = [];
for (let v = min; v <= max; v += step) majors.push(v);
```

## Common mistakes

- Expecting exactly `count` steps: `count` is a wish; the step is chosen to be round and to end on the scale.
- Starting your loop at `min` when `min` is not a multiple of the step: Gauge starts at the first multiple of the step
  at or above `min`.
