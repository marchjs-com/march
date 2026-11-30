`scrollFraction` measures scroll as a number from 0 to 1, once, right now. Either "how far has this scroller been
scrolled" (0 at the top, 1 at the very end) or "how far has this element travelled through the viewport" (0 as it
enters at the bottom, 1 as it leaves at the top). It is the measuring step behind `scrollTimeline`, `scrollIndicator`,
`parallaxLayers` and `stickyReveal`; use it directly when you want the value but not an animation.

## When to use

- You need the current progress in your own code (to draw on a canvas, to pick a step): **scrollFraction**.
- You want to be called on every scroll change with that value: `onScrollProgress(options, fn)`.
- You want an animation to follow the scroll: `scrollTimeline`; a progress bar: `scrollIndicator`; a signal:
  `scrollProgress`.

## How it works

It reads the layout at the moment you call it (no listeners, no caching), so call it inside a frame callback or
`onScrollProgress`, not in a loop.

- Without `track`: the scroll position of `source` (or the page) divided by how far it can scroll
  (`scrollHeight - clientHeight`; for `axis: "x"` the width, using the absolute value so RTL works). A source that
  cannot scroll gives 0.
- With `track`: the element's passage through the scroll port. 0 when the element's top edge touches the bottom of the
  port, 1 when its bottom edge leaves the top; the port is the viewport, or `source`'s box.
- `range: [a, b]` then maps only that part of progress to 0..1 and clamps outside it: `[0.2, 0.8]` is 0 until 20 % and 1
  after 80 %.

## Parameters

A `ScrollSource` object:

- `source` — the scrolling element (default: the page).
- `track` — the element to follow through the viewport (default: none, the scroll position itself).
- `range` — `[start, end]` as fractions of the progress, default `[0, 1]`.
- `axis` — `"y"` (default) or `"x"`.

## Returns

A number from 0 to 1.

## Example

```ts
import { scrollFraction, frameLoop } from "march/motion";

// draw a hero canvas that follows how much of its section has passed
function bindHero(section: HTMLElement, draw: (p: number) => void) {
  return frameLoop(() => {
    // 0 when the section enters at the bottom, 1 when it has left at the top;
    // the middle 60 % of that passage drives the drawing
    draw(scrollFraction({ track: section, range: [0.2, 0.8] }));
  });
}
```

## Common mistakes

- Calling it before the element is in the document: the box is empty, so the result is meaningless.
- Using it in a scroll handler without batching: it reads layout; use `onScrollProgress`, which runs once per frame.
- Expecting 0..1 to mean "element fully visible": for a tracked element 0.5 is the middle of its passage, not the
  moment it fills the screen.
