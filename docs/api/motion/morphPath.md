`morphPath(el, to, options?)` animates an SVG `<path>` from the shape it has now into a new shape: you give it the target
`d` string and it rewrites the element's `d` attribute on every frame, ending exactly on `to`. A circle turns into a star,
a wave into a flat line, a logo into another logo. It is the engine under `morphIcon`, and it runs on the shared clock, so
the global speed, "pause all" and reduced motion apply.

## When to use

- Change one path into another, any two shapes: **morphPath**.
- Toggle between the built-in icons (play, pause, menu, close...): **morphIcon**.
- Draw a stroke in, as if written: **drawPath**.
- Morph the clip outline of an HTML element (not an SVG path): **shapeMorph**.

## How it works

The starting shape is whatever the element's `d` attribute is when you call. The function builds a mixer between that and
`to`, then animates a number from 0 to 1 and writes `mixer(t)` into `d` on every frame. How the mixing works depends on
the two paths:

- Same commands in the same order (for example both are `M C C C Z`): every number is tweened directly, so curves stay
  curves and the motion is smooth and cheap. Arc flags are left as they are.
- Different commands or different numbers of them: both paths are resampled into the same number of evenly spaced points
  (`points`, default 72) and the points are blended. Mid-animation the shape is drawn from straight segments between
  those points, which look smooth when there are enough of them. If both shapes are closed, the start point of the
  second is rotated to line up with the first (least travel), which avoids twisting.

At the end `d` is set to exactly `to`, so the final drawing is your original data, not a resampled copy. Only the longest
subpath of a path is used in the resampled mode: shapes with holes or several pieces need paths with the same
commands.

Defaults are `duration: 600` and `easing: "in-out"`; every `animate` option works (`delay`, `easing: "spring"`,
`onComplete`...). Your `onComplete` still runs after the final `d` is set.

## Parameters

- `el` - the `<path>` element (any element with a `d` attribute).
- `to` - the target path data string.
- `options` - `AnimateOptions` plus `points` (resample count, default 72).

## Returns

A `Playback`, already playing. Pause, reverse or cancel it like any other. A cancelled morph leaves the `d` where it was
at that moment.

## Example

```tsx
import { morphPath } from "march/motion";

const SQUARE = "M20 20 H80 V80 H20 Z";
const CIRCLE = "M50 15 A35 35 0 1 1 49.9 15 Z";

function ShapeButton() {
  let path: SVGPathElement | undefined;
  let $round = false;
  const toggle = () => {
    $round = !$round;
    morphPath(path!, $round ? CIRCLE : SQUARE, { duration: 500, easing: "spring" });
  };
  return <button on:click={toggle} aria-pressed={$round}>
    <svg viewBox="0 0 100 100" width="64" height="64">
      <path ref={(el) => { path = el; }} d={SQUARE} fill="currentColor" />
    </svg>
  </button>;
}
```

## Common mistakes

- Calling it on an element with no `d`: there is nothing to start from, so it starts at the target and nothing moves. Set
  `d` first.
- Letting your markup rewrite `d` reactively while a morph runs: the two fight over the attribute.
- Expecting hole-and-island shapes (a letter "O", a logo with parts) to morph as a whole when the structures differ: only
  the longest subpath is resampled. Draw both with the same commands instead.
- Raising `points` very high for a small icon: it costs time on every frame for no visible gain.
