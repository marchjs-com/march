`cube` is a page transition in which the two pages are faces of a 3D cube: the old page hinges on its edge and turns
away while the new page swings in from the side, the two meeting at the moving edge. It is a ready-made `PageVariant`
for the router, not a function you call.

## When to use

For sequential navigation with a sense of direction, such as steps in an onboarding flow, tabs of a storefront or a
slideshow of pages. Going back plays the same turn the other way round, and in right-to-left layouts the direction is
mirrored. For flat reveals use `wipe`, `stack` or `curtain`; for a single card turning over use `flipPage`.

## How it works

- Both pages get a CSS `perspective(1400px)` transform with `rotateY` of 90 degrees and a `translateX` of 100%, so they
  sit on neighbouring faces. Forward in left-to-right text: the old page's origin is its right edge and it turns
  away to the left; the new page starts at the right with its origin on the left edge and swings to flat.
- Brightness drops to 0.6 on the face that is turned away, which gives the corner a shaded edge.
- Direction is `forward` or `back` (decided by browser history order) multiplied by `-1` in RTL.
- Every frame is an engine animation: global speed, "pause all" and reduced motion apply.

Because it needs 3D transforms, the pages should be allowed to overflow while turning: avoid `overflow: hidden` on a
wrapper directly around the page outlet.

## Example

```ts
import { pageTransitions, usePageTransitions, cube } from "march/motion";

pageTransitions({ type: "fade" });
usePageTransitions(cube);

const routes = [
  { path: "/step/1", component: Step1, meta: { transition: "cube" } },
  { path: "/step/2", component: Step2, meta: { transition: "cube" } },
];
```

## Common mistakes

- Not registering with `usePageTransitions(cube)`; the name would be unknown.
- Mixing transitions between two routes: when going forward, the route you arrive at decides; going back, the route you
  leave decides.
