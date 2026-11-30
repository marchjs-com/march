`definePageTransition(name, frames)` adds a new page transition type that routes can use in `meta.transition`. A page
transition animates the old page out and the new page in when the router swaps them. Built in are `"fade"`, `"slide"`, `"scale"`
and `"none"`; this function lets you add your own (the ready-made `circle`, `cube` and friends are registered through it).

## When to use

- Your own effect for route changes (a slide from below, a flip, a zoom): **definePageTransition**.
- One of the ready-made variants (`circle`, `cube`, `wipe`, `blinds`, ...): `usePageTransitions(circle)`, which calls this for you.
- Elements entering and leaving inside a page: **defineTransition** (the `transition:` directive).

## How it works

`frames` is a function `(side, dir, rtl, distance) => Keyframe[]` that the engine calls for each side of a swap:

- `side`: `"out"` for the page that leaves, `"in"` for the page that arrives.
- `dir`: `"forward"` or `"back"` (the browser history direction). Your frames decide how going back looks; the usual choice is the reverse.
- `rtl`: true in right-to-left documents. Mirror horizontal moves when you can.
- `distance`: the number of pixels the route (or `pageTransitions()` options) asked for; 32 by default.

Return the keyframes of that side (`[start, end]`), or `[]` for nothing. They play as engine animations, so global speed, "pause all"
and reduced motion apply (with reduced motion the swap is instant). Once registered, the name is valid in a route's
`meta.transition`, as a string (`"drop"`), as an object (`{ type: "drop", duration: 500 }`) or as a function of the params.
Page transitions must be on: call `pageTransitions()` once at startup.

## Example

```ts
import { definePageTransition, pageTransitions } from "march/motion";

// A page that drops in from above while the old one sinks away
definePageTransition("drop", (side, dir, _rtl, distance) => {
  const up = dir === "back" ? 1 : -1;
  return side === "in"
    ? [{ opacity: 0, transform: `translateY(${up * distance * 2}px)` }, { opacity: 1, transform: "none" }]
    : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateY(${-up * distance}px)` }];
});

pageTransitions({ type: "fade" });

const routes = [
  { path: "/", component: Home },
  { path: "/account", component: Account, meta: { transition: { type: "drop", duration: 420 } } },
];
```

## Common mistakes

- Not calling `pageTransitions()`: registered names are used only while page transitions are on.
- Frames that ignore `dir`: going back looks the same as going forward, which feels wrong.
- Animating layout properties (`left`, `height`) in the frames; use `transform`, `opacity`, `clip-path`, `filter`.
- Registering the same name twice: the second silently replaces the first.
