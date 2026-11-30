`press` is an action that gives an element a tactile "pressed" feel: while the pointer is down, the element shrinks a
little (to 97 % by default); when the pointer is released it springs back. It changes nothing but `transform`, so it
costs no layout, and it is the quickest way to make cards, tiles and custom buttons feel physical.

## When to use

- A clickable card, tile or custom control that should react to a press: **press**.
- A standard `Button` or `IconButton`: they already have their own pressed styling; do not add `press`.
- A hover effect (pull toward the pointer, tilt): `magnet` and `tilt` from the same module.
- An ink wave from the press point: `ripple`.

## How it works

Use it as `use:press` (no argument), `use:press={0.92}` (a scale) or `use:press={{ scale, easing }}`. On `pointerdown`
it plays a 90 ms scale-down and holds it; on `pointerup`, `pointerleave` or `pointercancel` it cancels the held
animation and plays the release back to `none`, 160 ms with the default easing, or with its own natural duration when
the easing is a spring (names starting with `spring`). The release is not filled, so no transform lingers afterwards
and the element can be pressed again at once. On cleanup it cancels any running animation.

It goes through the motion engine, so global speed and pause apply. With reduced motion on, a press does nothing.

## Parameters

- `el` — the element (given by `use:`).
- `raw` — optional: a number (the pressed scale) or `{ scale?: number; easing?: string }`. `scale` defaults to `0.97`,
  `easing` to `"easeOutBack"`. Use `"spring-wobbly"` for a bouncy release.

## Returns

A cleanup function that cancels the animations and removes the listeners. `use:` calls it for you.

## Example

```tsx
import { press } from "march/motion";

function PlanCard(props: { name: string; price: string; onPick: () => void }) {
  return (
    <div class="plan" role="button" tabindex="0" on:click={props.onPick}
      // a deeper press with a bouncy release
      use:press={{ scale: 0.94, easing: "spring-wobbly" }}>
      <h3>{props.name}</h3>
      <p>{props.price}</p>
    </div>
  );
}
```

## Common mistakes

- Putting `press` on an element that already sets its own `transform` (a rotated card): the press animation overrides
  the transform while it plays.
- Expecting keyboard feedback: `press` listens to the pointer only. Give keyboard users `:active` or `:focus-visible`
  styling.
- Using a very small `scale` such as `0.5` on large elements: the shrink looks like a bug, not a press.
