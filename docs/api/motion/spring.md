`spring` makes a number (or a list of numbers) chase another value with the physics of a spring. You give it a function
that returns the target, and it returns a value that glides toward it, overshoots a little, and settles. The result is a
reactive function: read it in JSX or in a computed value and the page follows. Because it keeps its velocity when the
target changes mid-flight, it feels natural for things you drag, follow or retarget often.

## When to use

- A value that should follow another with a living, physical feel: a panel position, a cursor follower, a scale, a
  chart value, a slider thumb: **spring**.
- A fixed-duration, eased move from one value to another (no overshoot): `tween`.
- Animating an element's CSS or attributes with keyframes: `animate`.
- A spring used as an easing curve inside an animation: `springEase`.

## How it works

`spring(source, options)` reads `source()` in an effect, so it re-targets whenever a signal the source reads changes. It
then integrates the spring equation on the motion clock (in small steps, so global speed and pause apply) until the
position and the velocity are within `precision` of the goal; then it stops its frame callback by itself, which costs
nothing at rest. The returned `Animated` value is a function: calling it returns the current number (or array) and
subscribes; it also has `peek()` (read without subscribing), `moving()` (true while it is still going, reactive) and
`snap(v)` (jump to `v` at once, no animation, velocity zero). Arrays animate every element together. With reduced
motion the value jumps to the target. It is cleaned up with the current owner.

## Parameters

- `source` — `() => number` or `() => number[]`; read reactively. The first value is the starting position.
- `options.stiffness` — spring strength, default 170: higher is faster and snappier.
- `options.damping` — friction, default 26: lower overshoots and wobbles more; around `2 * sqrt(stiffness * mass)` there
  is no overshoot.
- `options.mass` — default 1: higher is heavier and slower.
- `options.precision` — how close position and velocity must be to the goal to stop, default 0.01.

## Returns

An `Animated<T>`: `()`, `.peek()`, `.moving()`, `.snap(v)`.

## Example

```tsx
import { spring } from "march/motion";

function Follower() {
  let $x = 0;
  let $y = 0;
  // the dot lags behind the pointer and settles with a little overshoot
  const pos = spring(() => [$x, $y], { stiffness: 220, damping: 18 });
  return (
    <div class="stage" on:pointermove={(e: PointerEvent) => { $x = e.offsetX; $y = e.offsetY; }}>
      <i class="dot" style={{ transform: `translate(${pos()[0]}px, ${pos()[1]}px)` }} />
    </div>
  );
}
```

## Common mistakes

- Reading the source signal outside the function you pass: `spring($x)` receives a number, not a function; write
  `spring(() => $x)`.
- Mutating the returned array: it is the engine's output; copy it.
- Setting both a very high `damping` and a low `stiffness`: the value crawls and takes seconds to settle.
