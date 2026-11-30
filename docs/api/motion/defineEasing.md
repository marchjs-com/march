`defineEasing(name, definition)` registers an easing curve under a name, so you can write `easing: "snap"` anywhere the
engine takes an easing: `animate`, `timeline`, `clipReveal`, `defineMotion` presets, the `easing` of a `transition:`. An easing
turns linear time (0 to 1) into the shape of the motion: slow start, fast finish, overshoot, bounce. Themes and apps use
`defineEasing` to add their own house curves.

## When to use

- A curve you want to reuse by name in many places or let a theme override: **defineEasing**.
- A one-off curve: pass it straight to `easing` (a CSS string, a function, or the result of `springEase()` / `bounceEase()`).
- Several things at once (easings, keyframes, presets): **defineMotion** calls this for its `easings`.

## How it works

`definition` can be:

- a **CSS easing string**: `"cubic-bezier(.2,.9,.3,1)"`, `"steps(4, end)"`, `"linear(0, .5, 1)"`, `"spring(170, 26)"` (stiffness,
  damping, mass, velocity) or `"bounce(3, .35)"`. These can run natively on the compositor.
- a **function `(t) => number`** from 0..1. It must declare its parameter. It runs on the JavaScript path (the engine samples it
  on its clock), so it is not compositor-driven.
- an **`Ease`** object such as `springEase()` or `bounceEase()`, used as is.
- a **factory with no parameters** `() => Ease`, called when the name is first used (this is how `"spring"` is defined).

Registering a name again replaces it everywhere and clears the engine's cache. Built-in names include `"in"`, `"out"`, `"in-out"`,
`"back"`, `"expo"`, `"linear"`, the CSS keywords (`"ease-in"`...), `"spring"`, `"spring-soft"`, `"spring-snappy"`, `"spring-wobbly"`,
`"bounce"` and `"elastic"`. Unknown names fall back to `"out"` (or to a given fallback).

## Parameters

- `name` (string): the name to use in `easing`.
- `definition`: one of the four forms above.

## Example

```ts
import { animate, defineEasing, springEase } from "march/motion";

// A house curve from a CSS string
defineEasing("snap", "cubic-bezier(.2, .9, .3, 1)");
// A custom shape: fast start, slow middle, fast end (declares t)
defineEasing("squash", (t) => t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));
// A spring with your own feel
defineEasing("brand-spring", springEase({ stiffness: 220, damping: 18 }));

animate(card, { transform: ["translateY(24px)", "none"] }, { easing: "snap", duration: 320 });
```

## Common mistakes

- A function written without its parameter (`() => 0.5`): it has length 0, so it is treated as a factory that should return
  an `Ease`.
- Expecting a function easing to run on the compositor: only CSS-expressible curves do.
- Defining a name that collides with a built-in (`"out"`): it silently replaces it for the whole app.
