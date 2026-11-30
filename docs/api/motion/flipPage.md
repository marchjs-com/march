`flipPage` is a **page transition**: when the router moves from one page to the next, the old page turns on its vertical
axis like a card until it is edge-on, and the new page appears as the card's back side, turning to face you. It is
exported from `march/motion` under the name `flipPage` (its transition name, the string you use in routes, is
`"flip"`), so it does not collide with the `flip()` list helper.

## When to use

- A route change that should feel like turning a card: a flashcard deck, a product that opens its detail side, a
  settings page "behind" a profile.
- Other motions for other routes: `circle`, `wipe`, `stack`, `cube`, `zoomThrough`, `curtain`, `blinds`,
  `pixelDissolve`, `morphPage`. `PAGE_VARIANTS` lists all of them.
- The plain defaults (`fade`, `slide`, `scale`) need no import: `pageTransitions({ type: "slide" })`.
- Animating list reordering: that is `flip()` / `<For animate>`, a different thing.

## How it works

`flipPage` is a `PageVariant`, an object `{ name: "flip", frames }`. `frames(side, direction, rtl)` returns the
keyframes of the leaving page (`"out"`) or the entering one (`"in"`):

- The old page rotates `rotateY(0)` to `rotateY(±90deg)` inside a `perspective(1400px)` and is hidden at the halfway
  point, so you never see its mirror image.
- The new page starts at `rotateY(∓90deg)` (hidden), becomes visible at the halfway point and rotates to `rotateY(0)`.
- Going **back** reverses the direction of the turn, and in a right-to-left page (`dir="rtl"`) it is mirrored.

Nothing happens until you register it: `usePageTransitions(flipPage)` adds it under the name `"flip"`, then a page
selects it with `meta.transition`. It needs the router's page transitions switched on with `pageTransitions()`. Duration and easing come from the page-transition settings, not from the variant. When motion is
paused or reduced the engine ends the swap at once.

## Example

```ts
// src/main.ts: once at startup, after createRouter()
import { pageTransitions, usePageTransitions, flipPage, cube } from "march/motion";

pageTransitions();                 // page transitions on (default type: fade)
usePageTransitions(flipPage, cube); // register only the variants your pages use

// src/pages/card/[id].ts: this page turns over like a card
export const meta = { transition: "flip" };

// src/pages/gallery.ts: a type with its own timing
export const meta = { transition: { type: "cube", duration: 700 } };
```

## Common mistakes

- Writing `meta: { transition: "flipPage" }`: the transition's name is `"flip"`; `flipPage` is only the export's name.
- Forgetting `usePageTransitions(flipPage)`: an unregistered name does nothing.
- Importing the wrong `flip`: `import { flip } from "march/motion"` is the list helper; the page variant is `flipPage`.
