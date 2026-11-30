`timeTicks(duration, options?)` computes the tick marks of a time ruler: a list of `{ at, major }` entries from 0 to
`duration` ms, with a minor tick every `step` ms and a labelled (major) tick every `major` ms. When you do not give the
distances, it picks round ones for the duration (1, 2, 5, 10, 20, 50, 100, 250, 500 ms, 1 s, 2 s, 5 s, 10 s, 15 s,
30 s, 1, 2, 5, 10 min) so there are at most about 8 labels and about 40 ticks. `TimeRuler` draws its ticks with it;
you call it when you draw your own ruler, a canvas timeline or grid lines under the rows.

## When to use

- Grid lines or labels that must match a `TimeRuler` exactly.
- A ruler drawn on a canvas or in SVG where the component does not fit.
- Testing what a TimeRuler will show for a duration.
- For chart axes with dates, use the charts' `timeTicks` from `march/charts` (a different function, for calendar time).

## Parameters

- `duration` — the time across the ruler in ms. Negative values count as 0.
- `options` (optional):
  - `step` — minor tick distance in ms. Default: the smallest round distance that gives at most about 40 ticks, and
    never more than `major`.
  - `major` — labelled tick distance in ms. Default: the first round distance that gives at most 8 labels, is at least
    `step` and is a multiple of `step`.
  - `minor` — `false` returns only the labelled ticks (`step` becomes `major`).

## Returns

An array of `{ at: number, major: boolean }`, ordered from 0, every `step` ms, up to and including `duration` (within
half a millisecond). `major` is true where `at` is a multiple of the major distance. The list stops at 2000 entries
whatever the options. Labels are not included: a TimeRuler adds them with its `format`.

## Example

```tsx
import { timeTicks, timePercent } from "march/data";

timeTicks(2000);
// [{ at: 0, major: true }, { at: 50, major: false }, … { at: 250, major: true }, … { at: 2000, major: true }]
// 41 ticks: a minor tick every 50 ms, a label every 250 ms

timeTicks(10_000, { minor: false });
// [{ at: 0, major: true }, { at: 2000, major: true }, … { at: 10000, major: true }]

// grid lines under the rows of a timeline, at the ruler's labelled ticks
function Grid(props: { duration: number }) {
  return <div class="grid">
    {timeTicks(props.duration).filter((t) => t.major).map((t) =>
      <span class="grid-line" style={`inset-inline-start: ${timePercent(t.at, props.duration)}`} />)}
  </div>;
}
```

## Common mistakes

- Expecting labels in the result: it returns positions; format `at` yourself (or let TimeRuler's `format` do it).
- Giving a `major` that is not a multiple of `step`: a tick is major only where a minor tick lands on a multiple of
  `major`, so labels go missing (for `step: 100, major: 250` only 0, 500, 1000… are major).
- Passing seconds: `timeTicks(2)` is a 2 ms ruler with ticks every millisecond.
