`ease(input)` turns any way of describing an easing curve into one **Ease** object. An easing says how progress moves
from 0 to 1 over the duration of an animation: slow at the start and fast at the end, with a little overshoot, like a
spring. Everywhere the motion engine takes an `easing`, it calls `ease()` first, so a name, a CSS string and your own
function are interchangeable.

The returned `Ease` is a function `(t) => number` (t and the result are 0..1, an overshoot may go outside it) with two
extra fields: `css`, the same curve as a CSS easing string (or `null` when only JavaScript can run it), and `duration`,
the natural length in ms for springs.

## When to use

- You need to evaluate a curve yourself, for example to place dots along a spring or to feed a canvas: `ease("out")(0.5)`.
- You build a component that accepts `easing` from its user and want one resolved object.
- You want to know whether an easing can run natively: `ease(x).css !== null`.
- Just animating an element? Pass the same value straight to `animate(el, frames, { easing })`; no need to call `ease`.
- Your own named curve for everyone to reuse: `defineEasing()` (then `ease("mine")` finds it).

## How it works

The input is resolved in this order:

1. An `Ease` is returned as is; a plain function becomes an Ease with `css: null` (it runs on the JS path only).
2. A name from the registry. Names match the theme's CSS tokens, so `"out"`, `"--m-ease-out"` and `"var(--m-ease-out)"`
   are the same curve. Built in: `linear`, `in`, `out`, `in-out`, `back`, `expo`, `ease`, `ease-in`, `ease-out`,
   `ease-in-out`, `easeOutQuart`, `spring`, `spring-soft`, `spring-snappy`, `spring-wobbly`, `bounce`, `elastic`, plus
   the older camelCase aliases (`easeOutCubic`, `easeOutExpo`, `easeOutBack`, …). `easingNames()` lists the registry.
3. A CSS-like string: `cubic-bezier(x1,y1,x2,y2)`, `steps(4, end)`, `step-start`, `step-end`, `linear(0, .5, 1)`, and
   two March forms, `spring(stiffness, damping, mass, velocity)` and `bounce(count, decay)`.

Springs and bounces are sampled into a CSS `linear()` curve, so they can still run natively; in a browser without
`linear()` the engine falls back to a close cubic-bezier. If nothing matches, the `fallback` (default `"out"`) is used;
a missing or empty input also gives the fallback. Results are cached per name.

## Parameters

- `input` (`string | function | Ease | null | undefined`): the easing to resolve.
- `fallback` (`EaseInput`, default `"out"`): used when `input` is empty or not understood. If the fallback itself is
  unknown, you get `linear`.

## Returns

An `Ease`: callable, with `.css` and, for springs, `.duration`.

## Example

```ts
import { ease, animate } from "march/motion";

const out = ease("out");
console.log(out(0.5).toFixed(2)); // progress is ahead of time: fast start, soft landing
console.log(out.css);             // "cubic-bezier(.33,1,.68,1)"

const spring = ease("spring(300, 20)");
console.log(spring.duration);        // the natural length of this spring in ms
console.log(ease((t) => t * t).css); // null: a plain function cannot run natively

// The same values work anywhere an easing is accepted
animate(document.querySelector(".card")!, { transform: ["scale(.9)", "none"] }, { easing: "spring-snappy" });
```

## Common mistakes

- Expecting an unknown name to throw: it silently resolves to the fallback. Check with `easingNames()` when a curve
  "does nothing".
- Using a custom function and expecting off-main-thread playback: functions (`css: null`) force the JS path.
- Forgetting that `ease("spring")` brings its own `duration`; a duration you pass to `animate()` wins over it.
