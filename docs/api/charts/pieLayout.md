`pieLayout(values, options?)` computes the angles of a pie: for every value it returns where its slice starts and ends,
and its share of the total. `PieChart` calls it to place its slices; call it yourself when you draw a pie, a ring
gauge or any radial layout with your own SVG, but want the same arithmetic.

## Parameters

- `values` — the numbers, one per slice. Negative and non-numeric entries (`null`, `"abc"`) count as 0.
- `options.padAngle` — a gap between slices in radians (default 0). Each slice is trimmed by half of the gap at each
  end, and never by more than half of its own angle. When a single slice is the whole circle (share 1), nothing is trimmed.

## Returns

An array with one entry per value, in the same order:

- `start`, `end` — angles in radians, measured clockwise from 12 o'clock; the full circle is 2π (about 6.283).
- `value` — the cleaned value (never negative).
- `share` — `value / total`, from 0 to 1. If the total is 0, every share is 0 and every angle is 0.

The same module exports the SVG helper `arcPath` for turning an entry into a path `d` attribute.

## Example

```ts
import { pieLayout } from "march/charts";

const slices = pieLayout([50, 30, 20, -5]);
// [
//   { start: 0,       end: 3.1416, value: 50, share: 0.5 },
//   { start: 3.1416,  end: 5.0265, value: 30, share: 0.3 },
//   { start: 5.0265,  end: 6.2832, value: 20, share: 0.2 },
//   { start: 6.2832,  end: 6.2832, value:  0, share: 0   },  // -5 is treated as 0
// ]

// A small gap between slices, e.g. for a donut
const spaced = pieLayout([1, 1, 1], { padAngle: 0.05 });
const middle = (spaced[0]!.start + spaced[0]!.end) / 2; // where to put a label
```

## Common mistakes

- Treating the angles as degrees: they are radians.
- Expecting 0 to be at the right (3 o'clock) as in maths: 0 is the top, and the direction is clockwise.
- Passing a `padAngle` for a one-slice pie: the full circle stays whole by design.
