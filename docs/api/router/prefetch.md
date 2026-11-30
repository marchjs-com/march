`prefetch(to)` downloads the files a page needs, without running them, so that opening it later is fast. It is the cheap
kind of warm-up: only the network is used, no page code executes and nothing is created in memory.

## When to use

- You know the person will probably go to a page next (the "Next step" of a wizard): **prefetch("/step-2")**.
- Hover, focus, visible and idle prefetching of links is already done by `<Link prefetch="…">`; you do not need this
  for ordinary links.
- You want the page's module loaded and ready to run (for example before an animation): `preload(to)`.

## How it works

`to` is a route path (not a full URL). It finds the route that matches, and for a lazy route collects its page loader and
its layouts' loaders. Through the build manifest from `march build` it adds one round of `<link rel="modulepreload">`
for every chunk they need, so the browser fetches them in parallel. When a chunk is not in the manifest (the dev
server, tests) it falls back to `preload(to)`. It does nothing when there is no router, no matching route, the route
is given as a direct `component` (there is nothing to download), or the person has Save-Data on or a slow connection.
It returns nothing and never throws for unknown routes.

## Example

```tsx
import { prefetch, navigate } from "march/router";
import { Button } from "march/ui";

function Step1(props: { valid: () => boolean }) {
  return <Button
    variant="primary"
    // start downloading the next step as the pointer approaches
    on:pointerenter={() => prefetch("/checkout/payment")}
    on:click={() => navigate("/checkout/payment")}
  >Continue</Button>;
}
```

## Common mistakes

- Passing a full URL: pass the route path (`"/users/7"`), as in `navigate`.
- Expecting the page to be ready to run afterwards: it is only downloaded. Use `preload` for that.
