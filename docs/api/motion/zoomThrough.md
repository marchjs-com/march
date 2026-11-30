`zoomThrough` is a page-transition style that feels like flying forward: the old page grows toward the viewer, blurs
and fades out, while the new page comes up from the distance, sharpening and growing to its normal size. Going back
reverses the flight. It is a ready `PageVariant` object that you register once and then name in a route.

## When to use

- A move "deeper" into something (from a list to a detail, from an overview to a project) or any page change that
  should feel dramatic: `zoomThrough`.
- A calm, directional change: `wipe`, or the built-in `slide`.
- A change that grows from the clicked element: `circle` or `morphPage`.
- Pages with a lot of text that should stay readable during the move: use something lighter (`fade`); the blur makes
  both pages soft for the duration.

## How it works

`zoomThrough` is `{ name: "zoom-through", frames }`; note the hyphen in the name that goes into `meta.transition`. It
does nothing until it is registered with `usePageTransitions(zoomThrough)` and the router transition is turned on with
`pageTransitions()`.

During a forward swap, both pages animate at the same time:

- the outgoing page goes from normal to `scale(1.5)`, opacity 0 and a 6px blur;
- the incoming page goes from `scale(0.7)`, opacity 0 and a 6px blur to normal.

Going back, it is the other way around: the outgoing page shrinks away to `scale(0.7)`, and the incoming page arrives
from `scale(1.5)`, as if you flew back out. The frames are only `transform`, `opacity` and `filter`, so the browser can
animate them without re-laying out the page. The same engine rules as every page transition apply: global speed, "pause
all", slow motion, and an instant swap with reduced motion. Duration and easing come from `pageTransitions()` or the
route's `meta.transition` object.

## Example

```ts
import { createRouter } from "march/router";
import { pageTransitions, usePageTransitions, zoomThrough } from "march/motion";

createRouter({
  routes: [
    { path: "/", load: () => import("./Projects") },
    // Opening a project flies "into" it; going back flies out again.
    { path: "/project/:id", load: () => import("./Project"), meta: { transition: { type: "zoom-through", duration: 650 } } },
  ],
});

usePageTransitions(zoomThrough);
pageTransitions({ type: "fade" }); // other routes keep the plain fade
```

## Common mistakes

- Writing `meta: { transition: "zoomThrough" }`: the registered name is `"zoom-through"`. The variable name and the
  transition name differ.
- Forgetting to register it with `usePageTransitions(zoomThrough)`: the router then plays a slide.
- Using it for every route of a content-heavy site: the zoom and blur are strong and tire on frequent navigation. Save it
  for one or two meaningful moves.
