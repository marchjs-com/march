`prefetchLinks(max = 6)` looks at the links currently visible on screen and starts downloading the pages they lead to,
at the lowest priority, so the next click is fast. The router calls it for you after the first page; you rarely need
to.

## When to use

Call it yourself after you render a long list of links later (a lazy-loaded menu, a search result page) and want those
targets warmed up. Per link, `<Link prefetch="visible">` does the same on its own. To warm up one known route:
`prefetch(to)`; to also run it in memory: `preload(to)`.

## How it works

It does nothing when there is no router, no DOM, or the person has Save-Data on or a slow connection. Otherwise it
walks `<a href>` elements and skips those outside the viewport or with no size. For each one it works out the route:
`#/x` in hash mode, or a path under the app's base (other sites' addresses match nothing). Duplicates count once, and
it stops at `max` distinct routes. For each route that matches a lazy page (not one given as a direct `component`) it
adds `<link rel="prefetch">` hints for the page and its layouts through the build manifest. Nothing is run, only
downloaded. After the first page it runs when the browser is idle unless `prefetch: "none"` was set in `createRouter`.

## Example

```tsx
import { prefetchLinks } from "march/router";

// after a search result list has been drawn, warm up the first few visible result pages
async function showResults(q: string) {
  await renderResults(q);
  prefetchLinks(4);
}
```

## Common mistakes

- Expecting it to prefetch links below the fold: only links inside the viewport count.
- Calling it before the links are in the DOM: it sees nothing.
