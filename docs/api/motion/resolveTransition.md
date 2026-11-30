`resolveTransition` decides which page transition plays for one navigation: which type (`fade`, `slide`, `scale`,
`none` or a variant such as `circle`), how long, with which easing and how far. It merges three sources in a fixed
order: the route's own `meta.transition`, the app-wide defaults you gave to `pageTransitions()`, and March's built-in
defaults. The router integration calls it for every swap; you meet it directly only when you build tooling or tests
around page transitions. In an app, set the transition with `pageTransitions()` and `meta.transition`.

## When to use

- You want to preview or test which transition a route pair would get: **resolveTransition**.
- You set transitions in an app: use `pageTransitions({ type: "slide" })` once and `meta: { transition: "scale" }` on
  routes; this function does the rest.
- You need only the keyframes of a type: `transitionFrames`.

## How it works

`dir` is `"forward"` or `"back"`. Going forward the route being shown (`to`) decides; going back the route being left
(`from`) decides, so pressing back plays the same transition reversed rather than the previous page's own. A route's
`meta.transition` can be:

- a string: one of `fade`, `slide`, `scale`, `none`, or a name added by `definePageTransition` / `usePageTransitions`
  (unknown names are ignored);
- `false`: no transition (`none`);
- an object `{ type, duration, easing, distance }`;
- a function of the route params returning any of the above, so one route can vary by `:id`.

Each field then falls back independently: route, then `base`, then the default: type `"fade"`, duration from the
engine's default timing, easing `"out"`, distance `32` px.

## Parameters

- `base` — the app-wide `PageTransitionSpec` (what `pageTransitions()` was given).
- `to`, `from` — each a `{ meta?, params? }` side, or `null` / `undefined`.
- `dir` — `"forward"` or `"back"`.

## Returns

A `ResolvedTransition`: `{ type, duration, easing, distance }`, all fields filled.

## Example

```ts
import { resolveTransition } from "march/motion";

const base = { type: "slide", duration: 320 };
const photo = { meta: { transition: "scale" }, params: { id: "7" } };
const list = { meta: {}, params: {} };

// forward to the photo: the photo route decides
resolveTransition(base, photo, list, "forward"); // { type: "scale", duration: 320, easing: "out", distance: 32 }
// back to the list: the route left (the photo) decides again, so back plays scale reversed
resolveTransition(base, list, photo, "back");    // type "scale"
// the list route has no meta: the app default applies
resolveTransition(base, list, null, "forward");  // type "slide"
```

## Common mistakes

- Expecting the destination to decide when going back: it is the route you leave.
- Giving a type name nobody registered: it is silently ignored and the base or `fade` is used.
- Calling it in app code to start a transition: it only computes the choice; the router plays it.
