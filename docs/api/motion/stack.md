`stack` is a page transition in which the new page slides in over the old one like a card laid on a pile, while the old
page sinks back, shrinking a little and dimming. Going back reverses it: the top page slides away and the one beneath
rises again. It reads as moving deeper into the app and back out, which suits drill-down flows (list to detail,
settings to a sub-page).

## When to use

- Hierarchical navigation where the new screen is "on top" of the previous one: **stack**.
- Plain content swaps: the built-in `fade`, `slide` or `scale` from `pageTransitions()`.
- Other variants: `circle`, `wipe`, `cube`, `flipPage`, `zoomThrough`, `curtain`, `blinds`, `pixelDissolve`, `morphPage`
  (all from `march/motion`).

## How it works

`stack` is a `PageVariant`: `{ name: "stack", frames }`. It does nothing until you register it, and it needs page
transitions to be on:

1. Call `pageTransitions()` once after creating the router.
2. Call `usePageTransitions(stack)` (register only the variants you use, so the rest are not shipped).
3. Name it on a route: `meta: { transition: "stack" }`, or as the app default with `pageTransitions({ type: "stack" })`.

Forward: the new page comes in from the inline end (the right in LTR, the left in RTL) over the old one; the old one
scales to 92 % and darkens to 72 % brightness. Back: the page being left slides out toward the inline end above the
page below, which returns to normal size and brightness. The route that decides is the one shown going forward and the
one left going back (see `resolveTransition`). Every frame is an engine animation, so global speed, pause and reduced
motion apply (with reduced motion the swap is instant).

## Example

```ts
import { createRouter } from "march/router";
import { pageTransitions, usePageTransitions, stack } from "march/motion";

createRouter({
  routes: [
    { path: "/", component: Home },
    // the detail page lies on top of the list
    { path: "/projects/:id", component: Project, meta: { transition: "stack" } },
  ],
});

pageTransitions({ type: "fade" });
usePageTransitions(stack);
```

## Common mistakes

- Forgetting `usePageTransitions(stack)`: an unknown type name falls back to the app default silently.
- Using it between sibling pages (tabs): it implies hierarchy; use `fade` or `slide` instead.
- Expecting the old page to move: it only scales and dims; the new page does the travelling.
