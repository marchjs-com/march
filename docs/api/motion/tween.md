`tween(source, options)` makes a number follow another value over a fixed time. You pass a function that returns the
target; whenever that target changes, the tween's own value slides from where it is to the new target over `duration`
milliseconds with an easing curve, instead of jumping. The result is a signal-like value that you bind in JSX: the
interface updates on every frame of the slide and your component contains no animation code.

## When to use

- A number that changes in jumps and should look continuous over a known time: a counter, a chart value, a progress bar
  width, a panel height, a zoom level. `tween`.
- The same, as a spring with physics and carried velocity (dragging, a cursor-following element): `spring`.
- Full control of the options, vectors and more engine settings: `track` (`tween` is `track` with these defaults).
- A one-time effect on an element that starts on an event: `animate()`.
- Colours or CSS strings: `tween` is for numbers (and arrays of numbers such as `[x, y]`); use `animate()` for the rest.

## How it works

`tween(() => $target, { duration, delay, easing })` reads the source once to set the starting value and then watches it
reactively. Each time the source changes it plays an animation from the value the tween has now to the new target; if
the target changes again in the middle of a slide, the slide restarts from the current position. The returned value is
read like a signal (`$value` in March code), so any binding or computation that reads it updates every frame while it
moves, and only then.

It also has `peek()` (read without subscribing), `moving()` (a reactive `true` while a slide is running) and `snap(value)`
(jump to a value immediately, with no animation, for the first value or a reset). With reduced motion it jumps straight to the
target; "pause all" and the global speed setting apply, because it runs on the engine's clock. It belongs to the owner
that created it and stops when the component or branch goes away, so create it in a component body.

## Options

- `duration` - milliseconds. Default 300.
- `delay` - milliseconds to wait before each slide starts. Default 0.
- `easing` - a name from the easing registry (`"out"`, `"in-out"`, `"spring"`, ...), a CSS easing string, a function
  `(t) => number`, or an `Ease`. Default `"easeOutCubic"`.

## Returns

A function-like value (`Animated<number>` or `Animated<number[]>`): read it for the current value; `peek()`, `moving()`
and `snap(value)` as described above.

## Example

```tsx
import { tween } from "march/motion";

function Score(props: { value: number }) {
  // The displayed number counts toward the real score over half a second.
  const $shown = tween(() => props.value, { duration: 500, easing: "out" });
  return <div class="score">
    <strong>{Math.round($shown)}</strong>
    <progress max={100} value={$shown} />
    {/* Show a hint only while the number is still moving. */}
    <small class:busy={$shown.moving()}>updating</small>
  </div>;
}
```

## Common mistakes

- Using `peek()` in markup: it is read once and the screen never changes. Read the value itself.
- Passing the target as a plain value (`tween(5)`): it needs a function (`() => $target`) so that it can watch it.
- Creating it in a callback that runs later (a timer or event handler): there is no owner, so it is never cleaned up.
  Create it when the component runs.
- Expecting `Math.round()` of the value to be exact during the slide: it holds fractions; round when you display it.
