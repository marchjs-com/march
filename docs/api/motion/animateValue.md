`animateValue(from, to, options)` animates a value that has no element: a number for a counter, an array for a point or
colour channels, or a CSS-like string such as `"#fff"`. Each frame it calls your `onUpdate(value)` with the in-between
value, and you put it wherever you need it (text, a canvas, a signal, a variable). It is the same engine as `animate`,
so durations, easings (including `"spring"`), the global speed, "pause all" and reduced motion
behave identically.

## When to use

- A number that counts up when data arrives (a price, a score) or any tween you drive by hand: **animateValue**.
- A signal that should always follow another signal smoothly: the engine's `track(() => $target)` keeps this up for you.
- An element's CSS properties: **animate**.
- A canvas or WebGL scene with state fields: **canvas2d** or `webgl` as the target of a `timeline()`.

## How it works

The function wraps the value in a small object and runs it through the engine on the JavaScript path (`js: true`; it
is sampled on the shared clock, not the Web Animations API, because there is nothing for the browser to animate).

- Numbers are interpolated linearly in the eased time.
- Arrays are interpolated item by item; `onUpdate` receives the **same array** every frame, filled in place, so there
  is no allocation. Copy it (`[...v]`) if you keep it.
- Strings are parsed: colours are interpolated in the Oklab colour space (so `"#f00"` to `"#00f"` does not pass
  through a muddy middle) and CSS numbers with units are interpolated per number.
- Under reduced motion, unless `essential: true`, the animation jumps to its end state (`to`) instead of running.

## Parameters

- `from`, `to`: values of the same type (`number`, `number[]` or `string`).
- `options`: any `animate` option (`duration`, `delay`, `easing`, `iterations`, `direction`, `fill`, `essential`,
  `onComplete`, ...) plus `onUpdate(value)`. Default duration and easing come from the global motion settings.

## Returns

A `Playback` (`play`, `pause`, `reverse`, `seek`, `cancel`, `finished`, ...), already running.

## Example

```tsx
import { animateValue } from "march/motion";
import { effect, untrack } from "march";

function Balance(props: { amount: number }) {
  let $shown = props.amount;

  // Whenever the amount changes, count from the number on screen to the new one
  effect(() => {
    const target = props.amount;
    animateValue(untrack(() => $shown), target, {
      duration: 800,
      easing: "out",
      onUpdate: (v) => ($shown = v),
    });
  });

  return <strong>{$shown.toFixed(2)} TRY</strong>;
}
```

A second change while a count is running starts a second animation; cancel
the old Playback if you can get several updates in a row.

## Common mistakes

- Mixing types (`from` a number, `to` a string).
- Keeping the array that `onUpdate` receives; it is reused every frame.
- Writing to a signal inside the same effect that reads it, which loops: read the old value with `untrack`.
