`morphPage` is a page transition variant for the router: the new page grows out of the link or card the user just
pressed, as a rounded box that expands to the full page. Going back, the page shrinks into the same place. It is the
page-sized version of **morph**: the eye follows the thing it clicked into the new screen.

It is a `PageVariant` value, `{ name: "morph", frames }`. Register it, then name `"morph"` in a route's `meta.transition`.

## When to use

- A grid of cards or a list of links that open detail pages: **morphPage**.
- A reveal that starts at the exact point of the click, round: the **circle** variant.
- A button becoming a dialog on the same page: **morph**.
- One transition for the whole app: `pageTransitions({ type: ... })`.

## How it works

Registering the variant (through `usePageTransitions(morphPage)`) is what makes it available. The first time its frames
are requested, it also starts a global capturing `pointerdown` listener. That listener remembers the last pointer press:
its coordinates and the box of the nearest `a`, `button` or `[data-m-morph]` element under it. Mark a card with
`data-m-morph` when the clickable thing is not a link or button. The press that caused the very first navigation
happened before the listener existed, so that one opens from the default box.

For the new page, the frames are a `clip-path: inset(...)` that starts as that remembered box (relative to the animated
page area, corners rounded to 16 px) and opens to the whole page with no rounding, while the opacity rises from 0.6 to 1
in the first 35% of the time. The new page is placed above the old one while it grows. If there was no press, or the
pressed element lies outside the animated area (for example a link in the app shell), it opens from a default rounded
box instead. Going back, the frames are played reversed on the page that is leaving: it closes into the box. It follows
the router's duration and easing, the global speed and reduced motion (instant swap).

Only pointer presses are remembered; a keyboard navigation uses the last pressed box (or the default if there never was
one), so it can look like it opens from a stale place.

## Props

None: it is a value, not a component. Timing comes from `pageTransitions(options)` or the route's `meta.transition`
object (`{ type: "morph", duration: 600 }`).

## Example

```tsx
import { pageTransitions, usePageTransitions, morphPage } from "march/motion";

usePageTransitions(morphPage);
pageTransitions({ type: "fade" });

// src/pages/photos/[id].tsx
export const meta = { transition: "morph" };

// the list page: each card is the thing the next page grows from
function Card(props: { id: number; title: string }) {
  return <a class="card" href={`/photos/${props.id}`}>{props.title}</a>;
}
```

## Common mistakes

- Using the variant without registering it: `"morph"` is then unknown and the default transition plays.
- Wrapping the whole card list in one link: the grown box is the link's, not the card's.
- Expecting the same box for a keyboard activation: see above.
