`scaleTime` is `scaleLinear` for dates. You give it a start and an end date and a pixel range; it returns a function that
turns a date into an x position, a function back from a position to a date, and tick marks that fall on real calendar
boundaries (midnight, the first of the month, New Year) instead of arbitrary milliseconds.

## When to use

- The x axis of a time series, a timeline, a Gantt chart.
- Plain numbers: **scaleLinear**. Tick values only: **timeTicks**.

## How it works

The domain is two `Date`s or epoch milliseconds (anything else goes through `Number()`). Internally it is a linear scale on
milliseconds, so the mapping is linear in time. Members:

- `s(v)` — pixel for a `Date` or ms value.
- `s.invert(px)` — a `Date` at a pixel.
- `s.domain` — `[startMs, endMs]`, `s.range`.
- `s.ticks(n = 6)` — epoch ms values at "nice" calendar boundaries, about `n` of them. The unit follows the span: seconds,
  minutes, hours, days, weeks (Mondays), months, quarters, years.

Tick boundaries are computed in the viewer's local time zone, so "midnight" is local midnight. There is no clamping:
dates outside the domain map outside the range.

## Parameters

- `domain` — `[start, end]` as Dates or ms.
- `range` — `[start, end]` in pixels (default `[0, 1]`).

## Returns

A `TimeScale`.

## Example

```tsx
import { scaleTime, scaleLinear } from "march/charts";

const start = new Date(2026, 0, 1), end = new Date(2026, 11, 31);
const x = scaleTime([start, end], [40, 560]);
const y = scaleLinear([0, 100], [180, 20]);

const fmt = new Intl.DateTimeFormat("en", { month: "short" });
export const Axis = () => (
  <svg viewBox="0 0 600 200">
    {x.ticks(6).map((t) => <text x={x(t)} y="196" text-anchor="middle">{fmt.format(t)}</text>)}
    <circle cx={x(new Date(2026, 5, 15))} cy={y(72)} r="4" />
  </svg>
);
```

## Common mistakes

- Parsing date strings by hand: pass `Date` objects (or ms); a string such as "2026-06-15" is not a number and gives `NaN`.
- Expecting UTC ticks: they follow the local time zone.
- Mixing seconds and milliseconds.
