`pageTransitions(options?)` turns on animated page changes for the March router. Without it, navigating swaps the old
page for the new one instantly. With it, the old page fades, slides or scales out and the new one in, "back" plays the
animation in reverse, and an element that exists on both pages (a photo thumbnail and the big photo) can glide from one
place to the other. Every frame is an engine animation, so the global speed, "pause all", slow motion and reduced motion
reach it like any other animation. Call it once at startup, after `createRouter()`.

## When to use

- Give the whole app smooth navigation with one line: **pageTransitions**.
- More dramatic transitions (circle reveal from the clicked link, cube, flip, wipe): register the variants from this
  module with `usePageTransitions(...)` and pick them per route; see **PAGE_VARIANTS**.
- An element that grows out of the one clicked: the **morphPage** variant, or **morph** inside a single page.
- A transition for one component appearing or disappearing, not a route: `transition:` on the element, or **animate**.

## How it works

The router wraps every navigation in a function that `pageTransitions` provides. For each navigation it works out the
direction (forward, or back when the history moved to an earlier entry; see **navDirection**), finds the transition
(below), and runs one of two paths:

- With the browser's View Transitions API (when it exists and `viewTransitions` is not `false`): the page area gets a
  `view-transition-name`, the browser takes a snapshot of the old and new page and the engine animates the
  `::view-transition-old` / `-new` layers. Matching `data-m-shared="id"` elements on both pages get the same name, so
  the browser morphs them between positions.
- Without it: the old page animates out (40% of the duration), the router swaps, the new page animates in (60%), and
  shared elements FLIP from their old place.

Only the part of the page that changes animates: a `[data-m-transition]` element inside the page if there is one, else
the page itself, and the shell and layouts above it stay still. Named outlets and the modal outlet get the same
treatment (the modal's dialog opens and closes itself). With reduced motion or while paused, the swap is instant. If a
newer navigation starts meanwhile it wins and the older one is dropped.

Which transition a route uses: the route's `meta.transition` (a type name, `false` for none, an object
`{ type, duration, easing, distance }`, or a function of the route params). When going forward the new route decides;
when going back the route you leave decides, so back reverses the same animation. Otherwise the options you passed here
apply.

## Parameters

An options object, all optional:

- `type` - `"fade"` (default), `"slide"` (the new page comes from the inline end; RTL mirrors it), `"scale"`, `"none"`, or a
  name registered with `usePageTransitions`.
- `duration` - ms. Default: the global default duration (240 ms unless changed).
- `easing` - default `"out"`.
- `distance` - px a slide travels. Default 32.
- `target` - a CSS selector of the new page, used when the router outlet cannot be found (fallback path only).
- `viewTransitions` - set `false` to always use the engine path.

## Returns

A function that turns page transitions off again.

## Example

```tsx
// main.tsx: once at startup, after the router exists
import { createRouter } from "march/router";
import { pageTransitions, usePageTransitions, circle, morphPage } from "march/motion";

createRouter({ routes });
usePageTransitions(circle, morphPage);   // register the variants that routes name
const stop = pageTransitions({ type: "fade", duration: 200 });
// ... later, if you ever need plain navigation again: stop();

// src/pages/photos/[id].tsx: a page module can name its own transition
import { params } from "march/router";
export const meta = { transition: "circle" };   // forward: a circle opens from the clicked link; back closes it
export default function Photo() {
  const { id } = params();
  // the same data-m-shared on the list page and here makes the picture glide between them
  return <img data-m-shared={`photo-${id}`} src={`/media/${id}.jpg`} alt="" />;
}

// a route can also give a full spec: export const meta = { transition: { type: "slide", duration: 300 } };
```

## Common mistakes

- Calling it before `createRouter()`: there is no router to wrap yet.
- Naming a transition in `meta.transition` that was never registered: it is ignored and the default type is used.
  Register the variant with `usePageTransitions` first.
- Giving two elements on one page the same `data-m-shared`: only the first is used.
- Expecting it to animate a change of query or hash on the same page: it is for route changes.
