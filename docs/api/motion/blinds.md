`blinds` is a page transition in the style of venetian blinds: the new page is revealed through eight vertical strips
that open at the same time, until the strips meet and the whole page shows. It is a ready-made `PageVariant` (a name
plus the keyframes of the swap) for the router, not a function you call.

## When to use

Use it when a route change should feel like a deliberate, staged reveal (a portfolio, a landing site, a presentation).
For a plain, quiet change use the built-in `"fade"`, `"slide"` or `"scale"` types of `pageTransitions()`. Other
reveal shapes in the same family: `circle`, `curtain`, `wipe`, `pixelDissolve`, `morphPage`.

## How it works

Registering a variant makes its `name` (`"blinds"`) valid as a route's `meta.transition`. During a navigation the
router asks the variant for the keyframes of each side of the swap.

- Going forward, the new page sits above the old one and its `clip-path` animates from "all strips closed" to "all
  strips open" (eight strips, `clipAt(p, { shape: "blinds", count: 8, vertical: true })`). The old page stays still
  beneath it.
- Going back, the old page is clipped away the same way in reverse, so the page you return to is uncovered.
- Every frame is an engine animation: global speed, "pause all" and reduced motion apply (reduced motion swaps
  instantly). Duration and easing come from the route's `meta.transition` object or `pageTransitions()` options.

## Example

```ts
import { pageTransitions, usePageTransitions, blinds } from "march/motion";

pageTransitions({ type: "fade" });   // the default for every route
usePageTransitions(blinds);          // register the variant by its name

// In your routes: this route opens with the blinds, and back reverses them
const routes = [
  { path: "/gallery", component: Gallery, meta: { transition: "blinds" } },
  { path: "/", component: Home },
];
```

## Common mistakes

- Forgetting `usePageTransitions(blinds)`: an unknown `meta.transition` name is ignored and the default is used.
- Using it on a page without an opaque background: the old page stays visible through the new one even after the reveal.
- Expecting to configure the strip count: the variant is fixed at 8; for another count call `clipReveal(el, { shape:
  "blinds", count: 12 })` on an element instead.
