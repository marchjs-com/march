`circle` is a page transition in which the new page opens as a growing circle that starts where the user last pressed
(a link, a card, a button). Going back reverses it: the old page closes into a shrinking circle. It is a ready-made
`PageVariant` for the router, not a function you call.

## When to use

Use it for a drill-down that should feel connected to the thing the person touched: a photo grid opening a photo, a card
opening its detail page. When the pressed element should visibly grow into the page, `morphPage` is closer (a rounded
box grows out of the link); for a neutral reveal use `curtain` or `wipe`.

## How it works

- When you register it with `usePageTransitions(circle)`, one capture-phase `pointerdown` listener is installed on
  `window` (once, shared with `morphPage`); it remembers the pointer position of the last press anywhere on the page.
- When a navigation swaps pages, that position is converted to a percentage of the animated part of the page (the
  element marked `data-m-transition` if there is one, else the page) and used as the circle's centre. The circle
  radius reaches the farthest corner, so the page is fully uncovered at the end.
- Forward: the new page is placed above the old one (`z-index`) and its `clip-path` grows from radius 0 to the full
  size. Back: the old page is clipped down to nothing over the new one.
- With keyboard navigation, or when the page was opened without a press, the circle opens from where the last press
  was; if there was none yet, from the centre (50% 50%). The listener is already running from the registration, so the
  very first navigation opens at the pointer too.
- Every frame is an engine animation: global speed, "pause all" and reduced motion apply.

## Example

```ts
import { pageTransitions, usePageTransitions, circle } from "march/motion";

pageTransitions({ type: "fade", duration: 500 });
usePageTransitions(circle);

const routes = [
  { path: "/", component: Grid },
  // Opens as a circle from the card that was pressed
  { path: "/photo/:id", component: Photo, meta: { transition: "circle" } },
];
```

## Common mistakes

- Not registering the variant with `usePageTransitions(circle)` first.
- Expecting it to follow a keyboard "Enter" on a link: it uses the last pointer press, not the focused element.
- Putting `overflow: hidden` rounded wrappers around the page and then wondering about clipped corners: the circle
  clips the page box itself.
