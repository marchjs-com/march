`preload(to)` loads a page's code (and its layouts' code) ahead of time and returns a promise, so that navigating there
later does not wait for the download. Unlike `prefetch`, it also loads the modules into memory, ready to run.

## When to use

- You must be sure the next page is ready before something happens: a transition that should start without a delay, a
  button that should navigate instantly: **preload**.
- Just warming the network cache: `prefetch(to)`, which is cheaper.
- Ordinary links: `<Link>` already prefetches on hover.

## How it works

`to` is a route path. The router finds the matching route and imports its page together with its layouts, in parallel,
reusing a module that was loaded before (a second call is free). Pages given as a direct `component` resolve at once.
The returned promise **never rejects**: a path that matches no route, a missing router or a failed import all resolve
with nothing, and a failed import is forgotten so the real navigation tries again and shows its error view. The promise
tells you "loading finished", not "it worked".

## Example

```tsx
import { preload, navigate } from "march/router";

async function openReport(id: number) {
  const to = `/reports/${id}`;
  // load the page while the "generating" animation plays, then go without a blank moment
  await Promise.all([preload(to), playIntroAnimation()]);
  await navigate(to);
}
```

## Common mistakes

- Treating the resolved promise as proof the page exists: it resolves for unknown routes and failures too.
- Preloading many pages "just in case": each one downloads real code. Use `<Link prefetch>` or `prefetch` for guesses.
