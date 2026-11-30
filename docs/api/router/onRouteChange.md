`onRouteChange(fn)` runs your function every time the current route changes, with the new match (or `null` when no route
matches). It is for side effects that belong to navigation itself: sending a page view to analytics, moving focus to
the new page's heading, closing a menu.

## When to use

- A side effect that should happen once per navigation: **onRouteChange**.
- Showing something that depends on the current route (an active tab, a title): read `path()`, `params()` or `route()`
  in JSX instead; they update on their own.
- Stopping a navigation: `beforeLeave()` or a `guard`.

## How it works

It creates an effect on the router's current match. The first run (the route that is already current when you call it)
is skipped, so `fn` only sees changes. `fn` runs untracked: signals you read inside it do not re-trigger it. The effect
belongs to the current owner, so inside a component or another effect it stops by itself when that owner is disposed.
The match is `{ route, params, path, meta }`; changes that only touch the query or `#hash` of the same page do not
count as a route change.

## Example

```tsx
import { onRouteChange } from "march/router";

function Shell() {
  // runs after each navigation, not for the page that is already shown
  onRouteChange((m) => {
    analytics.pageview(m?.path ?? "(not found)");
    document.querySelector<HTMLElement>("main h1")?.focus();
  });
  return <main>{/* <Router /> … */}</main>;
}
```

## Common mistakes

- Expecting a call for the initial page: it is skipped; call your code once yourself if you need it.
- Using it to compute something for display: it returns nothing and is not reactive. Use `route()` or `params()`.
- Calling it where no owner exists (module level): it can never be stopped.
