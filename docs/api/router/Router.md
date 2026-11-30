`Router` is the component that draws your app's pages. You first describe your routes with `createRouter({ routes })`
(which address shows which page), then put `<Router />` once in your root component. It renders the layouts of the
current route, the page itself, a thin progress bar while a slow navigation loads, and the not-found, forbidden and
error screens. It does not decide anything about matching; it shows what the router state says.

## When to use

- Once, at the top of the app, after `createRouter(...)`. An app has one `Router`.
- Where a layout puts the next level (the page inside the shell): `<Outlet />`, not another Router.
- Side panels or modals driven by the URL: a named `<Outlet name="aside" />`.

## How it works

`Router` throws "call createRouter() first" if no router exists. It renders a hidden progress bar plus the first outlet
level (depth 0). Each level is its own region with its own error boundary and busy state:

- Layouts are created once and stay alive while you navigate below them; only the deepest level that differs from the
  last route is rebuilt. The shell keeps its state (scroll in a sidebar, an open menu).
- While a page or layout chunk loads, the level has `aria-busy="true"`; after 100 ms the `skeleton` shows, after 150 ms
  the progress bar appears. Before the very first page is ready, `loading` is shown.
- If a page throws or fails to load, that level shows `routeError` with a "Try again" button; the rest of the app keeps
  working.
- Every page receives the props `params`, `query` and `meta` of its match.
- The props are read once when the Router is created (they are not reactive).

## Props

- `loading` — what to show during the first load, before the first page is ready (a spinner, a splash screen).
- `skeleton` — what to show when a page has not arrived 100 ms after a click. A route's own `skeleton` option wins.
- `notFound` — the content when no route matches. Without it a plain "Not found" message is shown. The router's
  `notFound` option can also set it; this prop overrides it.
- `forbidden` — the content when a guard returns `false` for the route. Default: "Not allowed".
- `wrap` — `(page, to) => content`: wrapped around every page (not layouts). Call `page()` where the page should go.
  `to` is the route target (`path`, `params`, `query`, `meta`). Use it for page transitions or a common frame.

## Example

```tsx
import { render } from "march";
import { createRouter, Router } from "march/router";
import { Spinner } from "march/ui";

createRouter({
  routes: {
    "/": () => import("./pages/home.tsx"),
    "/users/:id": () => import("./pages/user.tsx"),
  },
  redirects: { "/home": "/" },
});

function App() {
  return (
    <Router
      loading={<Spinner />}
      notFound={<p>Nothing lives here.</p>}
      wrap={(page, to) => <main data-route={to.path}>{page()}</main>}
    />
  );
}

render(() => <App />, document.getElementById("app")!);
```

## Common mistakes

- Rendering `<Router />` before calling `createRouter()`: it throws.
- Mounting two Routers: use `<Outlet />` inside layouts for nested levels.
- Passing signals to the props and expecting changes: they are read once.
- Putting a guard's redirect logic in `forbidden`: a guard that returns a path redirects; `forbidden` is for `false`.
