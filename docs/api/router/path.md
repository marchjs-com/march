`path()` returns the current route path as a reactive string: `"/users/42"`. It has the app's base path, the `?query`
and the `#hash` removed, so it is the same in every deployment and compares directly with your route patterns.

## When to use

- Highlighting the current section, building breadcrumbs, or choosing a layout from the address: **path()**.
- Marking a link as current: `<Link>` already sets `aria-current` and the `active` class for you.
- The id inside the path: `params()`. The query string: `query()`. The `#part`: `hash()`.

## How it works

It reads a signal that the router updates **at the moment a navigation starts** (the click), before the new page has
loaded; this is what makes active links and breadcrumbs change at once. If the page is loading slowly, `path()` is
already the new address while the old page is still shown. In hash mode (and in memory history) it is the route inside
`#/…`; in history mode it is the pathname without the base, with the trailing slash and `index.html` dropped (`"/"` for
the root). It is `"/"` before the first navigation.

## Example

```tsx
import { path, Link } from "march/router";

function Crumbs() {
  // ["users", "42"] for "/users/42"; updates the moment a link is clicked
  const parts = () => path().split("/").filter(Boolean);
  return <nav aria-label="Breadcrumb">
    <Link href="/">Home</Link>
    <For each={parts}>{(p, i) => <span> / {p()}</span>}</For>
  </nav>;
}
```

## Common mistakes

- Expecting the query in it: `path()` stops before `?`; use `query()`.
- Comparing it to a pattern like `"/users/:id"`: it holds the real address; use `route()?.route.pattern` for the
  pattern.
