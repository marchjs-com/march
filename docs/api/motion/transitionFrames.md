`transitionFrames(type, side, dir, rtl, distance)` returns the keyframes of one half of a page transition: how the
page that is leaving ("out") or the page that is arriving ("in") should look from start to end. It is the table that
`pageTransitions()` reads whenever the router swaps pages, exposed so you can see or reuse the same frames: to preview a
transition, to animate something else with the same motion, or to test your own variant.

## When to use

- Choosing which transition a route uses: set `meta.transition` on the route and call `pageTransitions()`; you do not call
  `transitionFrames` yourself.
- Building a custom transition type: `definePageTransition(name, frames)` registers a function of the same shape as the
  one this function consults; `transitionFrames` then returns your frames for that name.
- Animating an element with the same motion as page changes (a panel that slides in like the page does): pass the result
  to `animate(el, transitionFrames("slide", "in", "forward"))`.

## How it works

For `type` it handles the built-ins; a name registered with `definePageTransition` (for example the variants from
`usePageTransitions`) wins over them, and `"none"` returns no frames at all. The result is an array of keyframes
(`[from, to]`) in the usual web animation format, with the start and end states ordered correctly for the side:

- `"fade"`: opacity only. In: 0 to 1. Out: 1 to 0.
- `"slide"`: opacity plus a horizontal shift of `distance` pixels (default 32). Going forward, the new page comes from the
  inline end (the right in left-to-right text, the left in RTL) and the old one leaves toward the start. `dir: "back"`
  reverses every movement, and `rtl: true` mirrors it.
- `"scale"`: opacity plus a small zoom. Going forward the new page settles down from a slightly larger size (1.04) and
  the old one shrinks away (to 0.96); going back is the opposite.
- Any other unknown name falls back to the slide motion, so check the spelling.

`side` is `"in"` or `"out"`, `dir` is `"forward"` or `"back"`, and `rtl` is whether the text direction is right-to-left.
The frames describe motion only; the duration and easing come from `pageTransitions()` options or the route's
`meta.transition`.

## Parameters

- `type` - `"fade"`, `"slide"`, `"scale"`, `"none"` or the name of a registered transition.
- `side` - `"in"` (arriving page) or `"out"` (leaving page).
- `dir` - `"forward"` or `"back"` (navigating back reverses the animation).
- `rtl` - `true` when the text direction is right-to-left. Default `false`.
- `distance` - pixels for the horizontal shift of `"slide"`. Default 32. Custom transitions receive it as well.

## Returns

An array of `Keyframe` objects (empty for `"none"`).

## Example

```ts
import { animate, transitionFrames } from "march/motion";

// Slide a side panel in with exactly the motion the router uses for a forward page change.
const panel = document.querySelector<HTMLElement>(".side-panel")!;
animate(panel, transitionFrames("slide", "in", "forward", false, 48), { duration: 280, easing: "out" });

// Close it with the matching outgoing frames.
function close() {
  return animate(panel, transitionFrames("slide", "out", "forward", false, 48), { duration: 200, easing: "in" });
}
```

## Common mistakes

- Expecting `transitionFrames` to run a page transition: it only returns the frames. Call `pageTransitions()` once at
  startup so the router uses them.
- Forgetting `rtl` in right-to-left apps: the slide then goes the wrong way for readers.
- Typing a transition name that is not registered: it silently behaves like `"slide"`.
