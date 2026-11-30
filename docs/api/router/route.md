`route()` returns the router's current match: the route definition that fits the address, its params, the path and its
merged `meta`. It is a reactive function, so reading it inside JSX, a `computed` or an effect keeps that code in step
with navigation. It returns `null` while the router has not matched anything yet, and when no route fits ("not found").

## When to use

- A layout or shell that needs to know which route is active: highlight a menu item, show a breadcrumb, read the
  route's `meta` (`meta.title`, `meta.requiresLogin`).
- Just the params or the query: `params()` and `query()` are shorter and always return an object (never `null`).
- Reacting to every change with a callback: `onRouteChange(fn)`.
- Whether a page is still loading: `navigating()`.

## How it works

`route` is a plain function over the router's internal signal; it holds no state of its own. The match changes when a
navigation has finished (the new page is ready, guards have passed), not when a link is clicked, so you never see a
half-done state. The returned `Match` has:

- `route` — the compiled route definition (`pattern` such as `"/users/:id"`, `meta`, `title`, `keep`, …).
- `params` — the values filled into the pattern (`{ id: "42" }`), all strings.
- `path` — the concrete path that matched (`"/users/42"`), without the base path or query.
- `meta` — the route's `meta` merged with the page module's own `meta` export.

## Returns

`Match | null`.

## Example

```tsx
import { route } from "march/router";

export function Breadcrumb() {
  // the function child is read in a live region, so the text follows every navigation
  return (
    <nav aria-label="Breadcrumb">
      {() => String(route()?.meta.section ?? "Home")} / {() => route()?.path ?? ""}
    </nav>
  );
}
```

## Common mistakes

- Treating it as always non-null: check for `null` (first load, not-found page).
- Reading it once at the top of a component body and expecting updates: the component runs once; read `route()` inside
  JSX, a `computed` or an effect.
- Comparing `path` with a pattern: `path` is the concrete address; the pattern is `route()?.route.pattern`.
