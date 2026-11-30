`usePageTransitions(...variants)` registers the extra page-transition styles you want to use: a circle that opens from
the clicked link, a turning cube, a wipe, a stack of cards and so on. The router can then play one of them when the
visitor moves between routes, chosen per route. Each style is its own export from `march/motion` (`circle`, `wipe`,
`stack`, `cube`, `flipPage`, `zoomThrough`, `curtain`, `blinds`, `pixelDissolve`, `morphPage`), and you register only the
ones you use, so styles you never register are not shipped in your bundle.

## When to use

- You want a richer page change than the built-in `fade`, `slide` and `scale`: register the variants, then name one in a
  route's `meta.transition`.
- All you need is a fade or a slide: skip this; `pageTransitions({ type: "slide" })` is enough.
- You want every variant (a gallery or demo): pass `...PAGE_VARIANTS`, the list of all ten.
- A style that does not exist yet: write the frames yourself and register them with `definePageTransition(name, frames)`.

## How it works

Each variant is an object `{ name, frames }`. `usePageTransitions` calls `definePageTransition(name, frames)` for each one,
so `name` becomes a valid `meta.transition` value. It also installs a small safeguard (once): pressing "pause all"
in the middle of a swap cancels the transition's pending snapshot animations so the new page shows at once instead of
hanging on the old picture.

The registration alone does nothing visible. You also need the router side, `pageTransitions()`, called once at startup
after `createRouter()`; that is what plays the frames. Choosing per route:

```
{ path: "/photo/:id", meta: { transition: "circle" } }
```

Going back plays the animation in reverse. Details of the built-in variants:

- `wipe`, `stack`, `cube` and `flipPage` follow the text direction (RTL mirrors them).
- `circle` and `morphPage` start where the pointer last pressed (a link or card); before any press (or after a
  keyboard-only visit) they start from the middle of the page.
- Every frame is an engine animation, so speed, "pause all", slow motion and reduced motion (instant swap) apply.

## Parameters

- `...variants` - any number of `PageVariant` objects (`{ name, frames }`). Call it again later to add more.

## Returns

Nothing (`void`).

## Example

```ts
import { createRouter } from "march/router";
import { pageTransitions, usePageTransitions, circle, cube } from "march/motion";

createRouter({
  routes: [
    // The photo page opens as a circle from the thumbnail that was clicked.
    { path: "/photo/:id", load: () => import("./Photo"), meta: { transition: "circle" } },
    { path: "/settings", load: () => import("./Settings"), meta: { transition: "cube" } },
    { path: "/", load: () => import("./Home") },
  ],
});

// Register only the variants the routes use, then turn page transitions on once.
usePageTransitions(circle, cube);
pageTransitions({ type: "fade" }); // the default for routes without meta.transition
```

## Common mistakes

- Naming a variant in `meta.transition` without registering it: the name is unknown and falls back to a slide.
- Calling `usePageTransitions` but never `pageTransitions()`: nothing plays.
- Registering all variants "just in case": each one you register is code you ship. Register what routes use.
- Expecting a transition when the visitor prefers reduced motion; the swap is instant by design.
