`hydrate()` starts your app on a page that `march build` already prerendered, without a blank flash. The server (or
build) sent real HTML, so the person sees content at once and crawlers have it; `hydrate` replaces that HTML with the
live app, in one step, when the live app is ready. Use it in place of `render()` in the entry file.

## When to use

- The app is built with `seo: { prerender }` and the HTML files already contain the rendered routes: **`hydrate`**.
- No prerendering, or a plain single-page app: use `render()`; `hydrate` falls back to it anyway.

## How it works

March builds DOM with fine-grained bindings instead of patching existing markup, so "hydration" here is a **swap**, not
an attach:

1. If `el` has no `data-m-prerender` attribute, it is exactly `render(fn, el)`.
2. Otherwise `prerenderedFor(el)` checks that the address shows the same route that was prerendered. If it shows another
   one (an SPA fallback, a hash route, a 404 fallback), the stale content is removed immediately and the app renders
   normally, so nothing wrong ever flashes.
3. If it matches, the app renders into an off-screen `<div>` while the prerendered page stays visible: links work and
   text can be selected. `<html>` has `data-m-hydrating` during that time, so entrance animations are skipped (the
   content is already on screen).
4. When the app is ready, its nodes replace the old ones in one step and the attribute is removed. "Ready" is: the
   router has its first view, nothing is pending, and no element inside is `aria-busy="true"`. A timer forces the swap
   after `timeout`.

State of the old DOM (scroll inside it, typed text) is not carried over; the swap happens before people usually touch
the page.

## Parameters

- `fn` — the root function, e.g. `() => <Router />`.
- `el` — the element that holds the prerendered HTML (`document.getElementById("app")`).
- `opts` — `HydrateOptions`: `ready` (`() => boolean`, when to swap; default described above) and `timeout` (ms before
  swapping anyway; default `4000`).

## Returns

A dispose function. Calling it completes the swap if it has not happened and tears the app down.

## Example

```tsx
import { hydrate } from "march/seo/hydrate";
import { Router } from "march/router";

// Replaces render(...) in main.tsx
const stop = hydrate(() => <Router />, document.getElementById("app")!, { timeout: 3000 });
// stop() unmounts the app (tests, hot reload)
```

## Common mistakes

- Using `render()` on a prerendered page: the old HTML is not removed first, so content shows twice.
- A custom `ready` that never becomes true: the page stays on the static HTML until `timeout`.
