`curtain` is a page transition like a stage curtain opening: the new page is revealed from the vertical centre line
outwards, until both halves reach the sides. Going back, the old page closes towards the middle. It is a ready-made
`PageVariant` for the router, not a function you call.

## When to use

When a route change should feel like a symmetrical, theatrical reveal: a landing page into a product page, a splash
into the app. It is direction-neutral (the same in left-to-right and right-to-left text). For a one-sided reveal use
`wipe`; for something that starts at the pointer use `circle`.

## How it works

- Forward: the new page sits above the old page and its `clip-path` animates from `inset(0% 50% 0% 50%)` (a zero-width
  slit in the centre) to `inset(0% 0% 0% 0%)` (the whole page). The old page does not move.
- Back: the old page is clipped back to the centre over the new page, uncovering it.
- Every frame is an engine animation: global speed, "pause all" and reduced motion apply; with reduced motion the
  swap is instant.

## Example

```ts
import { pageTransitions, usePageTransitions, curtain } from "march/motion";

pageTransitions({ type: "fade", duration: 600, easing: "in-out" });
usePageTransitions(curtain);

const routes = [
  { path: "/", component: Splash },
  // Reveals the app page from the middle; back closes it again
  { path: "/app", component: App, meta: { transition: "curtain" } },
];
```

## Common mistakes

- Skipping `usePageTransitions(curtain)`; the name `"curtain"` is then unknown and ignored.
- Using it on a page without an opaque background, so that the old page shows through the new one: give the pages a
  background colour.
- For the same shape on one element, not a page, use `clipReveal(el, { shape: "curtain" })`.
