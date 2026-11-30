`animateOf` normalises a chart's `animate` prop. Every chart takes `animate` as `true`, `false`, an easing name, an options
object, a function, or a signal holding one of those. `animateOf` turns the signal form into its current value and leaves
every other form alone, so the rest of the chart code can treat the prop as a plain value.

It is a building block for authors of chart components and custom marks. In application code you do not call it: you just
pass `animate` to the chart.

## When to use

- You are writing your own chart component that accepts `animate` and want the same prop shapes as the built-in charts:
  call `animateOf(props.animate)` inside the effect or accessor that draws, then hand the result to `motionOf`, `tween`,
  `presence` or `playMarks`.
- You only need to resolve the options for one mark: use **motionOf** with the value `animateOf` returned.

## How it works

- `typeof p === "function"` and `p.length === 0`: the prop is a reactive accessor (a signal, a computed, or the thunk the
  compiler makes from `animate={$fast}`). It is called, so calling `animateOf` inside an effect subscribes that effect to the
  signal.
- A function that declares a parameter (`({ index, key, phase }) => ...`) is the per-mark form. It is returned unchanged
  and called later, once per mark, by `motionOf`.
- Anything else (`true`, `false`, `"out"`, `{ stagger: 40 }`, `null`, `undefined`) is returned as is.

The function only reads the prop; it never starts an animation.

## Parameters

- `p` — an `AnimateProp` (`boolean | string | AnimateOptions | ((ctx) => ...) | null | undefined`) or a zero-argument
  function returning one.

## Returns

An `AnimateProp`: never a zero-argument function.

## Example

```ts
import { effect } from "march";
import { animateOf, motionOf } from "march/charts";

let $animate: boolean | string = "out";

effect(() => {
  // reads the signal, so this effect reruns when the chart's `animate` changes
  const how = animateOf(() => $animate);
  const m = motionOf(how, { index: 0, key: "a", phase: "update" });
  console.log(m); // { easing: "out", duration: 600, delay: 0 }
});
```

## Common mistakes

- Passing a per-mark function that takes no parameters: `() => ({ stagger: 40 })` has length 0, so it is called once as an
  accessor and its result is used for every mark. Declare the context parameter, even if unused, to get the per-mark form.
- Calling `animateOf` once outside an effect and caching the result: a signal's later changes are then missed.
