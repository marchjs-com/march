`bounceEase(bounces, decay)` builds an easing curve that lands like a ball: the value falls to its target, then hops
back a little and lands again, each hop smaller than the last. You hand the result to the `easing` option of `animate`
or any other engine call.

The engine already registers one with the default settings under the names `"bounce"` and `"easeOutBounce"`. Call
`bounceEase` yourself when you want more or fewer hops, or a lazier or livelier decay.

## When to use

For a playful landing: a dropped badge, a notification that falls into place, a reward icon. For a smooth stop use
`"out"` or `"expo"`; for an overshoot that swings around the target, `"back"` or a `"spring"`. A spring is usually the
more natural choice for interface motion; the bounce is deliberately cartoonish.

## How it works

The curve starts at 0 and reaches 1 for the first time at the end of the first, longest segment (a quadratic fall). It
then makes `bounces` more hops. Every hop reaches back to `decay` times the height of the previous one, and takes
proportionally less time (the segment widths shrink with the square root of the height, like a real ballistic bounce).
The value never exceeds 1: the "floor" is the target, and each hop goes back toward lower values and returns.

The result is an `Ease`: a function `(t) => number` for `t` from 0 to 1 that also carries `css`, a CSS `linear(...)`
curve sampled in 80 points. That lets the browser run the bounce natively on the compositor when it supports
`linear()`; otherwise the engine samples it on its own clock.

## Parameters and returns

- `bounces` (default 3): the number of hops after the first fall.
- `decay` (default 0.35): the height of each hop as a fraction of the previous one (0 to 1). Higher is livelier.
- Returns an `Ease`.

The same curve can be named in a string: `"bounce(4, 0.5)"` is `bounceEase(4, 0.5)`.

## Example

```ts
import { animate, bounceEase } from "march/motion";

// Drop a toast from above and let it bounce four times before it rests
animate(toast, { transform: ["translateY(-160px)", "none"] }, {
  duration: 900,
  easing: bounceEase(4, 0.4),
  fill: "forwards",
});
```

## Common mistakes

- Using a short `duration` (under 400 ms) with many bounces: the hops become a blur.
- Expecting the value to overshoot beyond the target; it only dips back from it.
- Using a `decay` of 1 or more: every hop is as tall as the first, which no longer looks like a ball settling.
