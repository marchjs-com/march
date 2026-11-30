`onScrollProgress(source, fn)` calls `fn(progress)` with a number from 0 to 1 whenever the page (or a scrolling box)
scrolls or resizes. It is the measuring tool under every scroll-driven effect in March: `scrollTimeline`,
`parallaxLayers`, `stickyReveal` and `scrollIndicator` are all built on it. Use it directly when you want to draw
something yourself from the scroll position, such as a canvas, a number or a CSS variable.

## When to use

- Drive your own rendering from scroll progress (a counter, a canvas frame, `--progress` for CSS): **onScrollProgress**.
- A signal you can read in markup: `scrollProgress()` from the same module, which wraps this idea in a signal.
- An element animated by scroll with keyframes: **scrollTimeline**.
- A reveal when an element comes into view, with no progress number: `use:inView` / `use:reveal`.

## How it works

Scroll and resize events are only a signal to measure. When one arrives, the engine schedules a measurement in the
read phase of the next frame (**measure**), computes the progress and calls `fn` once, however many events fired. The
function is also called once right after you register it, so you get the starting value without scrolling.

What the progress means depends on `track`:

- No `track`: the position of the scroll itself, 0 at the top and 1 at the bottom of what can scroll.
- With a `track` element: the passage of that element through the scrollport. It is 0 when the element's top edge
  is at the bottom edge of the viewport (it is just entering) and 1 when its bottom edge reaches the top (it has just
  left).

`range: [start, end]` narrows or shifts that window: progress is remapped so that `start` becomes 0 and `end` becomes 1,
then clamped. `axis: "x"` measures horizontal scrolling. `source` is the scrolling element, `null` for the page itself.
Listeners are passive.

## Parameters

- `source` - an options object, all optional:
  - `source` - the scrolling element (default: the page).
  - `track` - the element whose passage is measured (default: none, the scroll position itself).
  - `range` - `[start, end]` as fractions of the passage, default `[0, 1]`.
  - `axis` - `"y"` (default) or `"x"`.
- `fn` - `(progress: number) => void`, progress already clamped to 0..1.

## Returns

A stop function that removes the listeners and also cancels a measurement that is already queued for the next frame, so `fn` is not called after you stop.

## Example

```tsx
import { onScrollProgress } from "march/motion";

// An action that sets --p (0..1) on a section while it passes through the viewport,
// so CSS can use it: transform: translateX(calc(var(--p) * -200px)).
function scrollVar(el: HTMLElement) {
  return onScrollProgress({ track: el }, (p) => el.style.setProperty("--p", p.toFixed(3)));
}

export const Banner = () => <section class="banner" use:scrollVar>Sale ends soon</section>;
```

## Common mistakes

- Setting `source` to an element that does not scroll (an ancestor whose `overflow` is visible): it never fires.
  Pass the element with `overflow: auto` that holds the content.
- Doing heavy work inside `fn`: it runs every frame while scrolling. Keep it to cheap writes.
- Forgetting the returned stop function: the listeners stay on the page after the component is gone.
- Expecting it to stop with "pause all" or reduced motion: it only measures. The effects built on it decide what to
  do about those.
