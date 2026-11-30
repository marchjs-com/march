`playMarks` runs one animation for a whole set of marks. Each mark has its own easing, duration and stagger delay (taken
from the chart's `animate` prop), but they all ride a single clock on the motion engine. Every frame it calls your
`onUpdate` once with a function `progress(i)` that returns mark `i`'s eased progress from 0 to 1.

Charts that draw many marks at once (bars, slices, dots) use it to avoid one tween per mark. It is for chart authors; app
code uses the chart's `animate` prop.

## When to use

- Many marks that move together and share one redraw (a bar set, a pie): `playMarks`.
- One shape with numeric fields to interpolate, such as a single arc or line: **tween**.
- Keeping leaving marks alive until their exit has played: combine with **presence**.

## How it works

For each mark `i < n` it asks `motionOf(how, { index: i, key: keyOf(i), phase })` for its timing. Marks whose motion is
`null` get progress 1 at once. The easing is resolved with the engine's `ease`; the duration is the motion's `duration`,
else the easing's own, else 600 ms. The total run time is the largest `delay + duration`.

`onUpdate(progress)` is called immediately with every mark at its start (progress 0 before its delay), then on each engine
frame, and finally with `() => 1` so everything ends exactly on its target. `progress(i)` is 0 before the mark's delay, 1
after its duration, and the eased fraction in between.

It returns `null` and does nothing when reduced motion is on or when no mark animates; draw the final state yourself then.

## Parameters

- `n` — number of marks.
- `how` — the `animate` prop (use `animateOf` first if it may be a signal).
- `phase` — `"enter"`, `"update"` or `"exit"`.
- `keyOf` — key of mark `i`, passed to a per-mark `animate` function.
- `onUpdate` — called each frame with `progress`.

## Returns

`{ cancel() }` or `null`. Call `cancel()` before starting a new run, or on cleanup.

## Example

```ts
import { playMarks } from "march/charts";

const values = [4, 9, 6];
const bars: SVGRectElement[] = [];

const run = playMarks(values.length, { easing: "out", stagger: 60 }, "enter", (i) => `bar-${i}`, (p) => {
  values.forEach((v, i) => bars[i]!.setAttribute("height", String(v * 10 * p(i)))); // grow from 0
});
if (!run) values.forEach((v, i) => bars[i]!.setAttribute("height", String(v * 10))); // reduced motion: jump
```

## Common mistakes

- Ignoring a `null` result: nothing is drawn if you only draw inside `onUpdate`.
- Starting a second run without cancelling the first: both write the same marks.
