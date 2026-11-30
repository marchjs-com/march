`matchRoute(routes, path)` finds which route a path belongs to and returns that route with its params, or `null` when
none matches. It is the matching step of the router, exported for tools and tests that need the same answer without
navigating.

## When to use

- A sitemap generator, link checker, prerender script or test that asks "which page serves `/users/42`?":
  **matchRoute(router.routes, "/users/42")**.
- Reading the params of the page being shown: `params()`.

## How it works

`routes` is the compiled list: the `routes` you get back from `createRouter()` (already sorted best-score first). The
first route whose pattern matches wins. Params come back as strings with percent-escapes decoded
(`/files/a%20b` gives `"a b"`), a missing optional param is simply absent, and a wildcard's value keeps its slashes.
Special case: a wildcard route that matched with an **empty** wildcard (`/motion/*` for `/motion`) is only a fallback;
if any other route matches the path, that one wins. The result is `{ route, params, path }`. `route` is the compiled
route (its `component`, `load`, `layouts`, `meta`), `path` is the path you asked about. Query and `#hash` must be
removed beforehand. A malformed escape (`%E0%A4%A`) makes `decodeURIComponent` throw.

## Example

```ts
import { createRouter, matchRoute } from "march/router";

const router = createRouter({
  routes: { "/users/new": () => import("./new.tsx"), "/users/:id": () => import("./user.tsx") },
});

const hit = matchRoute(router.routes, "/users/42");
console.log(hit?.route.pattern, hit?.params);  // "/users/:id" { id: "42" }
console.log(matchRoute(router.routes, "/users/new")?.route.pattern); // "/users/new" (more specific)
console.log(matchRoute(router.routes, "/nope")); // null
```

## Common mistakes

- Passing a path with `?query` or `#hash`: split it off first.
- Passing the raw route table instead of compiled routes: use `createRouter(...).routes`.
