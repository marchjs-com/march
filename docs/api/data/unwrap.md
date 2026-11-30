`unwrap(prev, next, span)` makes a circular value continuous. Headings, clock hands and angles repeat every `span`
units (360 degrees, 60 minutes); when such a value crosses its seam, the raw number jumps (350° → 10°) and anything
that animates towards it would spin the long way back. `unwrap` returns the number nearest to `prev` that equals
`next` modulo `span`, so the animation takes the short way round.

## When to use

Use it when you feed a wrapping quantity into something that tweens: a Gauge with `wrap`, a rotation in your own SVG,
a spring from the motion engine. Compass and AnalogClock already call it for their heading and hands; you need it only
for your own dials. To bring a value back into one turn for display, use `normHeading` (for degrees) instead.

## Parameters

- `prev` — the last continuous value you produced. Pass `NaN` (or any non-finite number) the first time: `next` is
  then returned unchanged.
- `next` — the new raw reading, in any turn.
- `span` — the length of one turn (360 for degrees, 60 for a minute scale).

## Returns

`prev + d`, where `d` is the signed shortest distance from `prev` to `next` on the circle, between `-span / 2` and
`+span / 2`. The result can grow past `span` or below 0; keep it, and pass it back as `prev` next time.

## Example

```ts
import { unwrap } from "march/data";
import { computed } from "march";

unwrap(350, 10, 360);   // 370: 20° forward, not 340° back
unwrap(10, 350, 360);   // -10
unwrap(NaN, 10, 360);   // 10: the first reading

// a heading that a needle can follow smoothly
let last = NaN;
const continuous = computed(() => (last = unwrap(last, rawHeading(), 360)));
```

## Common mistakes

- Passing the previous raw reading as `prev` instead of the previous unwrapped result: the value then snaps back to
  one turn and the jump returns.
- Showing the unwrapped number to people ("370°"): format it with `normHeading` or a modulo first.
- Using it for values that do not wrap (a speed): it would bend a large real change into a small one.
