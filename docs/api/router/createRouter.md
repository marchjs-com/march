`createRouter` starts the router of your app. You give it a table of routes (which address shows which page) and it
begins listening to the browser's address bar: it reads the current address, loads the matching page (and its layouts)
and keeps the live `path()`, `params()` and `query()` signals in sync. It draws nothing itself: you render the pages
with `<Router />` and move around with `navigate()` or `<Link>`.

## When to use

Once, at start-up, in an app that has more than one page. A single-view widget with no addresses does not need it.
Only one router exists per page: a second `createRouter()` (hot reload, a test) disposes the first and takes over.
For a router that must not touch the page's address (a preview pane, a widget inside another app, a test) pass
`history: memoryHistory()`.

## How it works

- `routes` is an object `{ "/users/:id": loader }` or a list of `{ path, … }` definitions. A function value is a
  **loader** (`() => import("./user.tsx")`): the page is downloaded only when first needed. Use the object form
  `{ component, load, layouts, meta, title, preload, head, skeleton, keep }` when you need more. `component` is a direct
  component, `load` a loader, `layouts` a list of loaders whose layouts wrap the page, `keep: true` keeps the page
  alive when only its params change. Routes are sorted so the most specific one wins (`/users/new` before
  `/users/:id`).
- `mode`: `"history"` (default) uses real addresses (`/app/users/7`). Where the page cannot change its address
  (`file://`, a sandboxed iframe) it falls back to hash addresses (`#/users/7`) with the same routes. `"hash"` always
  uses `#/…`. With `history` set, nothing of the page's address is touched at all.
- `base`: the folder the routes live under. Default `"auto"` (a `<base href>`, else what `march build` wrote, else the
  folder of the entry script), or a path such as `"/app"`.
- `redirects`: `{ "/old/:id": "/new/:id" }`. Params are carried over; the history entry is replaced.
- `guard(to)`: runs before every page is shown. Return `false` to block (a "Not allowed" view on the first load, a
  cancelled navigation later), a path string to redirect, anything else to allow. Pages and layouts can export a
  `guard` of their own.
- `notFound` (the page for unknown addresses), `title(to)` (the document title), `scroll` (default on: new pages start
  at the top, Back restores the old position), `prefetch` (`"idle"` default, or `"none"`) and `outlets` (route tables of
  named outlets, see `Outlet`).
- It returns `{ navigate, back, routes, dispose }`. `routes` are the compiled, sorted routes, ready for `matchRoute`.

## Example

```tsx
import { render } from "march";
import { createRouter, Router, Link } from "march/router";

createRouter({
  routes: {
    "/": () => import("./pages/home.tsx"),
    "/users/:id": () => import("./pages/user.tsx"),
    "/admin": { load: () => import("./pages/admin.tsx"), meta: { role: "admin" }, title: "Admin" },
  },
  redirects: { "/people/:id": "/users/:id" },
  // send visitors without the role to the sign-in page
  guard: (to) => (to.meta.role === "admin" && !isAdmin() ? "/sign-in" : true),
  notFound: () => <p>No such page.</p>,
});

render(() => (
  <div>
    <nav><Link href="/" exact>Home</Link> <Link href="/admin">Admin</Link></nav>
    <Router loading={<p>Loading…</p>} />
  </div>
), document.getElementById("app")!);
```

## Common mistakes

- Writing `"/users": { component: () => import(...) }`: `component` is a component, not a loader. Use `load` for lazy
  pages, or give the loader directly as the value.
- Calling `createRouter()` after `render()`: `<Router />` throws "call createRouter() first".
- Putting slow work in `guard`: it runs on every navigation and delays the page.
