`tween(target, keys, how, first, opts)` is the animation helper that chart marks (a bar, a slice, a point) use to move
from where they are drawn now to where the data says they should be. It returns an accessor holding the shape to draw
this frame. It is an internal building block exported for people who write their own chart parts; in app code you set
the chart's `animate` prop and never call it.

## When to use

- You write a custom mark or chart component that should animate like the built-in ones (same `animate` prop, same
  reduced-motion handling, same global speed and pause).
- You only want to animate one number in an app: use the motion engine's `animateValue` or a `spring` instead.

## How it works

`tween` must run inside a component (it creates an effect and registers a cleanup). It keeps a signal with the shape on
screen and an effect that watches `target()`:

1. When `target()` changes it compares each of the `keys` with what is shown. If none differ, or the `animate` setting
   resolves to "off" (`animate={false}`), or the user prefers reduced motion, the new shape is shown at once.
2. Otherwise it plays one playback on the shared motion clock from the current values to the new ones, interpolating
   the listed keys (numbers, or arrays of numbers of the same length) and copying every other field unchanged. A new
   change cancels the run in progress and starts from the shape currently shown, so quick data changes never jump.
3. The first run uses the `enter` phase: if you pass `first`, the mark starts from `first(initial)` (for example a bar
   with height 0) and tweens to the target; without it, the mark simply appears in place. Later runs are `update`; while
   `opts.leaving()` is true the phase is `exit`.

Timing (easing, duration, delay, stagger) comes from `how()`, an `AnimateProp` resolved per mark with its index and key.

## Parameters

- `target` — accessor of the shape the mark should have (an object of numbers and other fields).
- `keys` — the field names to interpolate.
- `how` — accessor returning the chart's `animate` prop.
- `first` — optional: maps the target to the starting shape of an entrance.
- `opts` — `index` (accessor, for stagger), `key` (passed to an `animate` function), `leaving` (accessor; true while the
  mark is exiting), `onSettle` (called when the target is reached; after an exit, remove the mark here).

## Returns

An accessor of the shape to draw now.

## Example

```ts
import { tween } from "march/charts";

// inside a component that draws one bar
function bar(props: { value: () => number; animate: () => boolean; index: () => number }) {
  const shape = tween(
    () => ({ h: props.value() * 2, w: 24 }),   // where the bar should be
    ["h"],                                      // only the height is interpolated
    props.animate,
    (to) => ({ ...to, h: 0 }),                  // new bars grow up from height 0
    { index: props.index },                     // used for the stagger option
  );
  return () => `height: ${shape().h}px; width: ${shape().w}px`;
}
```

## Common mistakes

- Calling it outside a component or effect: the cleanup that cancels the animation has no owner.
- Listing a key whose value is not a number (or equal-length number arrays): non-numeric values are not interpolated;
  the target value is used at once.
- Reading `how()` once: pass an accessor so a changed `animate` prop takes effect.
