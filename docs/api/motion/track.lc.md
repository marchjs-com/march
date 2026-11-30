`track(source, options)` creates a signal that follows another value smoothly. You give it a function that returns the
target (a number, or an array of numbers such as `[x, y]`); whenever that target changes, the signal does not jump to
it but glides there, either over a fixed time or like a physical spring. Bind the result in JSX and the screen follows
the target with motion, with no animation code in your component.

## When to use

- A value that changes in jumps (a counter, a scroll offset, a pointer position, a selected index) but should look
  continuous: `track`.
- The same, with a duration and an easing curve, and the simplest wording: `tween(() => $x, { duration })`. It is `track`
  with a duration-based preset.
- The same, as a spring that carries velocity (dragging, a following cursor): `spring(() => $x)`, or `track` with
  `spring: true`.
- An animation that starts on an event and plays once (a toast sliding in): `animate()`.
- Animating from a start value to an end value without a source signal: `animateValue(from, to, options)`.

Note: `track` (lower case) is the function; `Track` (capital) is an unrelated internal class for compiled keyframes.

## How it works

`track(() => $target, options)` reads the source once at the start to set the initial value, then watches it: each time
the source changes it starts moving the output toward the new target. It returns a function that you read like a
signal (`$x` in March code, `x()` in plain JavaScript; so bindings and effects that read it update on every frame while it moves), plus three helpers:

- `$x.peek()` - the current value without subscribing.
- `$x.moving()` - a reactive boolean: `true` while it is moving.
- `$x.snap(value)` - jump to a value immediately, with no animation (for example on first load or a reset).

There are two ways to follow:

- Timed (default): a tween from the current value to the new target. It takes the animation options: `duration`
  (default as the engine's default), `easing`, `delay` and so on. When the target changes in the middle of a move, the
  tween restarts from where the value is now.
- Spring (`spring: true` or `spring: { stiffness, damping, mass, precision }`): a physical simulation with defaults
  stiffness 170, damping 26, mass 1 and precision 0.01. Velocity is kept when the target changes, so quick changes feel
  natural. It stops (and `moving()` turns false) when both the speed and the distance to the target are below the
  precision.

With arrays, every element is followed together; the signal holds one array that is rewritten in place on every frame (copy it if you keep it). With
reduced motion the output jumps straight to the target. It uses the shared engine clock, so "pause all" and the speed
setting apply. The tracker belongs to the current owner: it stops when the component or the branch that created it goes
away. Create it in a component body, not in a callback that runs later.

## Parameters

- `source` - `() => number | number[]`, a function that returns the target. Reading signals inside it makes the follower
  respond to them.
- `options` - the engine's animation options (`duration`, `easing`, `delay`, ...) except `onUpdate`, plus `spring`
  (`boolean` or `{ stiffness, damping, mass, precision }`).

## Returns

A signal-like function of the same type as the source value, with `peek()`, `moving()` and `snap()`.

## Example

```tsx
import { track } from "march/motion";

function FollowDot() {
  let $x = 0;
  let $y = 0;
  // The dot springs toward the pointer; velocity carries across fast pointer changes.
  const $pos = track(() => [$x, $y], { spring: { stiffness: 220, damping: 22 } });
  return <div class="pad" on:pointermove={(e: PointerEvent) => { $x = e.offsetX; $y = e.offsetY; }}
              style="position: relative; height: 240px">
    <span class="dot" style={{ position: "absolute", transform: `translate(${$pos[0]}px, ${$pos[1]}px)` }} />
    <p>{$pos.moving() ? "moving" : "still"}</p>
  </div>;
}
```

## Common mistakes

- Calling `$pos.peek()` in JSX: it is read once and never updates. Read `$pos`.
- Mutating or storing the array it gives you: it is the same array, rewritten each frame. Copy it (`[...$pos]`) if you need a snapshot.
- Passing a source that returns non-numbers (strings, colours): only a number or an array of numbers is supported. For
  colours or CSS strings use `animate()`.
- Creating it outside an owner (in a timer): it will never be cleaned up.
