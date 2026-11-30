`transitionOutlet()` returns the DOM element of the outlet whose content is being swapped by the navigation in
progress, so a page-transition system knows which part of the screen to animate. Layouts above it (the header, the
sidebar) are left still; only that outlet's page fades, slides or morphs. It returns `null` outside a browser or when
no such outlet is on screen.

## When to use

- **App code: almost never.** To animate pages use `pageTransitions()` from `march/motion`; it calls this for you.
- You write your own page animation (with `setNavigationWrapper`) and need to find the element that holds the page
  that is about to change, for example to name it for a View Transition.

## How it works

Every level of the router renders a `div.m-outlet` with a `data-depth` attribute (0 for the outermost). When the router
decides a navigation, it records the depth of the deepest level that actually changes. `transitionOutlet()` looks that
depth up and returns `document.querySelector('.m-outlet[data-depth="N"]')`.

- A navigation that only swaps the page inside one layout gives the outlet that holds the page.
- A navigation between two different layouts gives the outlet of the first layout that differs.
- The value reflects the **latest** decision, so ask for it inside the function you pass to `setNavigationWrapper`
  (after the router has set it), not at start-up.
- The page content is usually `transitionOutlet()?.firstElementChild`.

## Returns

`Element | null`.

## Example

```ts
import { setNavigationWrapper, transitionOutlet } from "march/router";

setNavigationWrapper(async (apply) => {
  // the outlet that is about to change; the shell around it stays still
  const outlet = transitionOutlet();
  const out = outlet?.firstElementChild as HTMLElement | undefined;
  if (out) await out.animate({ opacity: [1, 0] }, { duration: 100 }).finished;
  apply();
  (transitionOutlet()?.firstElementChild as HTMLElement | undefined)?.animate({ opacity: [0, 1] }, { duration: 140 });
});
```

## Common mistakes

- Caching the returned element: the page inside it is replaced on every navigation; ask again each time.
- Animating the whole `#app` element instead: the layouts would move too.
- Expecting a result without a router or before the first page.
