`springEase` turns spring physics into an easing curve you can give to any animation. Instead of a fixed curve like
`ease-out`, the animated value follows a damped spring: it speeds toward the goal, overshoots a little and settles,
the way a real object on a spring would. The result has a natural duration (how long that spring takes to come to rest),
and a CSS `linear()` description so the browser can run it natively.

## When to use

- An `animate()` call, a transition or a timeline step should feel springy (a dialog popping in, a card dropped into
  place): `easing: springEase({ stiffness, damping })`.
- You are happy with a ready spring: use the named easings `"spring"`, `"spring-soft"` (softer, 120 / 14),
  `"spring-wobbly"` (bouncier, 180 / 9), which are `springEase` with those settings.
- A reactive value that follows a signal with a spring: `spring()`. It does not make an easing; it simulates the spring
  live.

## How it works

The function solves the spring equation exactly (under-, critically or over-damped depending on the damping ratio) and
returns an `Ease`: a function from progress `0..1` to position, with two extra properties. `duration` is the natural
settle time in ms: the moment after which the spring stays within 0.1 % of the goal. `css` is a `linear(...)` string
sampled from the same curve (64 points) for WAAPI and CSS. When you pass the easing to `animate` without a `duration`,
the engine uses `ease.duration`, so a stiff spring is quick and a soft one takes longer; pass your own `duration` to
stretch or squeeze the same curve. The curve can go beyond 1 (overshoot), so do not use it for properties that cannot
exceed their range (`opacity` clamps; `scale` or `translate` show the overshoot).

## Parameters

An optional object:

- `stiffness` — default 170. Higher: faster, tighter.
- `damping` — default 26. Lower: more bounce; higher: less. Near `2 * sqrt(stiffness * mass)` it does not overshoot.
- `mass` — default 1. Higher: heavier, slower to react.
- `velocity` — initial velocity as a fraction of the distance per second, default 0; it gives a "thrown" start (the
  curve starts moving at once in the direction of the throw).

## Returns

An `Ease`: callable `(t) => number`, with `.css` (a `linear()` string) and `.duration` (ms).

## Example

```ts
import { animate, springEase } from "march/motion";

// a springy, slightly wobbly pop-in; the duration comes from the spring itself
animate(dialogEl, [{ transform: "scale(.8)", opacity: 0 }, { transform: "none", opacity: 1 }], {
  easing: springEase({ stiffness: 220, damping: 14 }),
});

const soft = springEase({ stiffness: 120, damping: 14 });
console.log(soft.duration); // the natural settle time in ms
```

## Common mistakes

- Giving `duration: 200` to a wobbly spring and expecting the full bounce: the curve is squeezed into 200 ms and looks
  frantic; let the natural duration apply.
- Using it on `opacity` or `filter` values that cannot go past their limits: the overshoot is clipped or looks odd.
- Expecting `css` to exist for custom JS easings: only this and the built-in curves have it.
