`interpolatePath(from, to, options)` prepares a **morph between two SVG shapes**. You give it the `d` strings of the
two paths and it returns a function `mix(t)`: call it with a number from 0 to 1 and it returns the `d` string of a
shape that is that far along the way. At 0 you get exactly `from`, at 1 exactly `to`. It does not animate anything by
itself: feed it a progress value from `animate()`, a slider, a scroll position or a spring.

## When to use

- Your own morph driven by something other than time (a scroll-linked or slider-linked shape change).
- A morph that needs custom per-frame code. For the common case (animate a `<path>` into another `d` over time) use
  `morphPath(el, to, options)`, which wraps this function in an engine animation.
- Moving along a path: `followPath()`. Drawing a stroke: `drawPath()`.

## How it works

It chooses one of two strategies once, when you call it:

1. **Same structure**: both paths have the same list of commands, with the same number of numbers each (for example two
   shapes built from `M … C … C … Z`). The numbers are blended one by one, so curves stay curves and the result is
   exact and cheap. The three flag-like numbers of arc commands (rotation, large-arc, sweep) are kept from `from`
   instead of blended.
2. **Different structure**: both paths are flattened and resampled to the same number of evenly spaced points (the
   longest subpath of each), and the points are blended; the result is a polyline `d` (`M … L … Z`). When both shapes
   are closed, the start point of the second is rotated to the position that makes the points travel the least, so a star
   becomes a circle without twisting through itself.

Numbers in the result are rounded to 2 decimals. Only one subpath of each shape takes part in the resampled strategy.

## Parameters

- `from` (`string`): the start shape's `d`.
- `to` (`string`): the end shape's `d`.
- `options.points` (number, default `72`): how many points the resampled strategy uses. Higher is smoother and
  heavier; it has no effect for same-structure paths.

## Returns

`(t: number) => string`: the `d` at progress `t`. Values of `t` at or below 0 return `from`, at or above 1 return `to`,
exactly as you wrote them. Overshoot (a spring going past 1) therefore clamps rather than extrapolates.

## Example

```tsx
import { interpolatePath } from "march/motion";

const star = "M50 5 L61 38 L95 38 L67 58 L78 92 L50 71 L22 92 L33 58 L5 38 L39 38 Z";
const circle = "M50 5 A45 45 0 1 1 49.99 5 Z";
const mix = interpolatePath(star, circle, { points: 96 });

export function MorphSlider() {
  let $t = 0;
  return (
    <div>
      <svg viewBox="0 0 100 100" width="160"><path d={mix(Number($t))} fill="currentColor" /></svg>
      <input type="range" min="0" max="1" step="0.01" bind:value={$t} />
    </div>
  );
}
```

## Common mistakes

- Expecting curves to survive when the structures differ: the result is then a polyline (smooth enough at 72+ points,
  but not curves). Give both shapes the same commands when you need true curves.
- Passing a path with several subpaths and expecting all of them to morph: only the longest one is used when
  resampling.
- Calling `interpolatePath` on every frame: build the mixer once and call `mix(t)` per frame.
