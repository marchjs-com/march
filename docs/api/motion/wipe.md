`wipe` is a page-transition style: the new page is revealed by a straight edge that sweeps across the screen, like a
squeegee pulling the old page away. Going forward it moves in from the inline end (the right edge in left-to-right
languages), and going back it moves from the inline start; in right-to-left languages it mirrors itself. It is a ready
`PageVariant` object that you register once and then name in a route.

## When to use

- A clean, directional change between pages that follow each other (steps of a flow, next / previous article): `wipe`.
- Something that grows out of where the visitor clicked: `circle` or `morphPage`.
- A page that sits on top of the old one with depth: `stack`; a 3D turn: `cube` or `flipPage`.
- A plain fade or slide with no registration: `pageTransitions({ type: "fade" })`.

## How it works

`wipe` is `{ name: "wipe", frames }`. It does nothing until it is registered with `usePageTransitions(wipe)` and the router
transition is turned on with `pageTransitions()`. The routes that should use it set `meta: { transition: "wipe" }`.

When the pages swap, the incoming page is shown on top (`z-index: 2`) and is clipped with a `clip-path` that opens like a
sliding door: at the start it shows none of the new page, at the end all of it. The outgoing page stays still beneath
and is simply covered. Because the animation is only a clip, the new page does not move or scale, so its content
keeps its layout. Going back, the wipe starts from the opposite edge, so back feels like the reverse of forward. In RTL
the edges swap.

Like every page transition, it is an engine animation: global speed, "pause all", slow motion and reduced motion
(the swap is instant) apply. The duration and easing are the ones set in `pageTransitions()` or in the route's
`meta.transition` (an object form `{ type: "wipe", duration: 500 }` is allowed).

## Example

```ts
import { createRouter } from "march/router";
import { pageTransitions, usePageTransitions, wipe } from "march/motion";

createRouter({
  routes: [
    { path: "/", load: () => import("./Home"), meta: { transition: "wipe" } },
    // An object form gives this route its own timing.
    { path: "/pricing", load: () => import("./Pricing"), meta: { transition: { type: "wipe", duration: 600 } } },
  ],
});

usePageTransitions(wipe); // register the style once
pageTransitions();        // turn page transitions on
```

## Common mistakes

- Setting `meta.transition: "wipe"` but not calling `usePageTransitions(wipe)`: the name is unknown, so the router plays
  a slide instead.
- Expecting the old page to be animated: only the new page is clipped; the old one stays until it is covered.
