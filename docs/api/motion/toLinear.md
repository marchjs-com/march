`toLinear(fn, points)` turns any easing function into a CSS `linear()` string. It samples your function at evenly spaced
moments between 0 and 1 and writes the values as one long `linear(...)` timing function that the browser can play on its
own, off the main thread. March uses it to make springs and bounces native; you can use it for your own custom curve.

## When to use

- You have a custom easing written as a function (a wobble, a physics curve) and want it as a CSS string for
  `Element.animate()`, a CSS `transition-timing-function` or a stylesheet.
- You want to see or store the result of `springEase()` / `bounceEase()`, whose `css` property is built with this
  function.
- You just want a named easing for the engine: use `defineEasing("name", fn)` instead. Note that a plain function there
  stays JavaScript-only (no `css`); pass `toLinear(fn)` as a string if you want it to run natively.

## How it works

The function is called at `points + 1` evenly spaced values of `t` (0, 1/points, ..., 1). Each result is rounded to three
decimals. To keep the string short, a sample is dropped when a straight line between its neighbours already predicts it
within 0.002; the points that stay are the ones where the curve really bends. The output looks like
`linear(0, 0.31 8.3%, 0.78 16.7%, 1)`. The first and last values are written without a percentage.

The easing is only as accurate as its sample count: a gentle curve is fine with the default 48, a spring with many fast
oscillations needs more (`springEase` uses 64, `bounceEase` 80). `linear()` is not understood by very old browsers; check
`supportsLinear()` if you use the string yourself.

## Parameters

- `fn` - a function from progress `t` (0..1) to the eased value. It may go below 0 or above 1 for overshoot.
- `points` - how many segments to sample. Default 48. More points follow the curve more closely and make a longer
  string.

## Returns

A string such as `"linear(0, 0.24 4.2%, ..., 1)"`.

## Example

```ts
import { toLinear } from "march/motion";

// A damped wobble: starts at 0, overshoots, and settles at 1.
const wobble = (t: number): number => 1 - Math.cos(t * 9 * Math.PI) * Math.exp(-5 * t);

const css = toLinear(wobble, 60);

document.querySelector<HTMLElement>(".badge")!.animate(
  [{ transform: "translateY(-30px)" }, { transform: "none" }],
  { duration: 700, easing: css },
);
```

## Common mistakes

- Using too few points for an oscillating curve: the result looks angular. Raise `points`.
- Forgetting that the function must end at 1: a curve that finishes at 0.98 leaves the animation slightly short.
- Passing a function that depends on time in ms; `fn` receives progress 0..1.
