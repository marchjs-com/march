`Outlet` marks the hole in a layout where the next level of the page goes. A route can have layouts (an app shell with a
header and sidebar) around its page; each layout renders `<Outlet />` where the page or the next layout belongs. With a
`name` it is a second kind of outlet: a region of the screen (a side panel, a modal) whose content is chosen by the URL
and opens independently of the main page.

## When to use

- A layout needs to show "the rest of the route": `<Outlet />`. (A layout also receives the same content as
  `props.children`, which is how older layouts are written.)
- A side panel or detail pane whose state should be in the address, so it survives reload and can be shared:
  `<Outlet name="aside" />` with `openOutlet("aside", "/users/7")`.
- A page that opens over the current one (a photo, a settings sheet): `<Outlet name="modal" />` with
  `navigate(to, { modal: true })` or `<Link modal>`.
- Not for showing a component based on a signal: use `<If>` or `<Show>`.

## How it works

- Plain `<Outlet />` must sit inside a layout, or it throws "`<Outlet/>` outside a layout". Layouts are mounted once
  and stay alive while the route changes below them; only the deepest level that differs is rebuilt. Each level has its
  own error boundary (message and retry) and a busy state (`aria-busy`), so the layout around a loading page stays
  usable.
- Named outlets come from `createRouter({ outlets: { aside: { "/users/:id": loader } } })`. The URL holds the target
  in a `?~aside=/users/7` query key; `openOutlet("aside", null)` closes it. The page component receives
  `{ params, query, meta, close }`. `close()` empties the outlet.
- The modal outlet needs no table: it shows the route the person navigated to with `modal: true`, and the page behind
  stays the one it was opened from. Back (or `closeModal()`) closes it; a direct visit or a reload of the modal's
  address shows it as a normal full page.
- `empty` is what a named outlet shows when it has no content. `children` of a named outlet is a wrapper
  `(page, close) => node`, for example to put the page in a `Dialog`.
- The named-outlet code loads lazily, only where `name` is used.

## Example

```tsx
import { Outlet, Link, openOutlet } from "march/router";
import { Dialog } from "march/ui";

// pages/_layout.tsx: the shell stays mounted while the page below it changes
export default function Layout() {
  return <div class="shell">
    <header><Link href="/">Home</Link></header>
    <main><Outlet /></main>
    {/* a side panel driven by ?~aside=/users/7 */}
    <aside><Outlet name="aside" empty={<p>Pick a user</p>} /></aside>
    {/* the modal route, wrapped in a dialog; close() goes back */}
    <Outlet name="modal">{(page, close) => <Dialog open onClose={close}>{page()}</Dialog>}</Outlet>
  </div>;
}

const showUser = (id: number) => openOutlet("aside", `/users/${id}`);
```

## Common mistakes

- Using `<Outlet />` in a normal component outside a layout: it throws.
- Forgetting the matching `outlets` table for a named outlet other than `"modal"`: the target never matches a route.
- Rendering the same layout without any `<Outlet />` (and not using `children`): the page never shows.
