`pixelDissolve` is a page transition variant for the router: the new page appears cell by cell, like a picture being
filled in with squares, instead of fading or sliding. It is a retro, playful look that suits games, portfolios and
creative sites more than business apps.

It is a `PageVariant` value, `{ name: "pixel", frames }`. Register it, then name `"pixel"` in a route's `meta.transition`.
Its export name and its transition name differ.

## When to use

- A playful, digital reveal between sections of a showcase or game site: **pixelDissolve**.
- A calm, general change: the default `fade`, or **curtain** / **wipe**.
- Choosing a variant per route: `meta.transition`; see **PAGE_VARIANTS** for all names.

## How it works

The page area is divided into a grid of 12 columns by 8 rows (96 cells). The new page is clipped with one `clip-path:
polygon(...)` that contains every cell; a cell that is "on" is drawn at full size and one that is "off" collapses to a
point, so every step has the same number of points. The cells are switched on in 12 equal steps (about 8 cells per step),
in a fixed shuffled order, so the page seems to sparkle in. The order is generated with a fixed seed, so the same
transition looks identical every time (tests and screenshots repeat).

The step changes are instant (each keyframe uses `steps(1, end)`), and the duration you give the transition is spread
over the 12 steps. Going forward, the new page is on top and dissolves in; going back, the page that is leaving dissolves
away in the reverse order, revealing the previous page. The effect ignores text direction (it is not mirrored in RTL).
Reduced motion and "pause all" make the swap instant, like every transition.

## Props

None: it is a value, not a component. Set the timing with `pageTransitions({ duration })` or the route's
`meta.transition` object. About 500 to 800 ms looks right: shorter reads as a flicker.

## Example

```tsx
import { pageTransitions, usePageTransitions, pixelDissolve } from "march/motion";

usePageTransitions(pixelDissolve);
pageTransitions({ type: "fade" });

// src/pages/level-2.tsx: this route uses the pixel dissolve, with its own duration
export const meta = { transition: { type: "pixel", duration: 700 } };
export default () => <main><h1>Level 2</h1></main>;
```

## Common mistakes

- Writing `type: "pixelDissolve"`: the registered name is `"pixel"`.
- Skipping registration (`usePageTransitions`): the name is unknown and the default transition plays.
- Using it in a big dashboard that is revisited often: it is a statement, not a utility, and can get tiring.
