`Link` is the router's link: an `<a>` that moves between pages of your app without reloading the browser. It keeps the
things people expect from a link (a real `href`, open in a new tab, copy the address, middle click) and adds what an
app needs: it marks itself as the current page, downloads the target page ahead of the click and shows a small spinner
when the navigation is slow.

## When to use

- A link to another page of the app: **Link**.
- A link to another site, a `mailto:` or a `#fragment`: you can still use `Link`, it leaves them to the browser, but a
  plain `<a>` says the same thing.
- A link that must look like a button: `<Button href="/start">` (it renders a `Link` inside the app).
- Moving after something happened (a save finished): `navigate()` from code.

## How it works

`Link` renders one `<a>` and returns it once; only the attributes that depend on the route are reactive.

- `href` is a registered route (type-checked when `pages.d.ts` exists) with an optional `?query` and `#hash`, or a
  function returning one (``href={() => `/users/${$id}`}``) that re-reads when its signals change. The written `href`
  attribute is relative to the current address (`../flow`), so it is right under any base and when opened in a new tab
  (hash mode writes `#/flow`).
- Active state: the link gets `aria-current="page"` and the class `active` when the current path equals its path, or by
  default also when it is below it (`/users` is active on `/users/7`). `exact` turns that off (needed for `/`). The
  query is ignored. Your own `aria-current` prop wins.
- A click navigates on the client with `navigate()`. It is left to the browser when it was already handled
  (`defaultPrevented`), a non-main mouse button, a Ctrl/Cmd/Shift/Alt click, `target="_blank"`, or when the `href` is
  outside the app (a scheme, `//host`, `#fragment`).
- `replace` replaces the history entry instead of adding one. `modal` opens the page over the current one in
  `<Outlet name="modal" />`. `outlet="aside"` opens the target in that named outlet (`?~aside=/path`) instead of the
  page.
- `prefetch` (`preload` is its older name) decides when the target page is downloaded, not run: `"hover"` (default;
  pointer enter and keyboard focus), `"visible"` (when it scrolls into view), `"idle"` (once the browser is idle) or
  `"none"`. Nothing is fetched when the person has Save-Data on or a slow connection.
- While a navigation to this link's page takes longer than 150 ms, the link gets `aria-busy="true"` (the stylesheet
  shows a spinner).
- Every other prop (`class`, `title`, `data-*`, `on:…`) goes to the `<a>`. Your own `onClick`, `onFocus` and
  `onPointerenter` run first and Link's work follows: calling `preventDefault()` in your `onClick` keeps the router
  out of that click.

## Example

```tsx
import { Link } from "march/router";

function Sidebar(props: { projects: { id: number; name: string }[] }) {
  return <nav>
    {/* exact: "/" would otherwise be active on every page */}
    <Link href="/" exact>Home</Link>
    <Link href="/projects">Projects</Link>
    <For each={props.projects}>{(p) =>
      // a live href, preloaded as it scrolls into view
      <Link href={() => `/projects/${p().id}`} prefetch="visible">{p().name}</Link>}
    </For>
    {/* the photo opens as a modal over this page */}
    <Link href="/photos/3" modal>Photo</Link>
  </nav>;
}
```

## Accessibility

It is a real link: focusable, activated with Enter, announced as a link, and `aria-current="page"` tells screen readers
which entry is the current one. Give icon-only links an `aria-label`.

## Common mistakes

- Using `<a href="/users">` for internal pages: it reloads the whole app. Use `Link`.
- Forgetting `exact` on the home link: it is "current" on every page.
- Putting a query in the `href` and expecting it to count for `active`: only the path is compared.
- Writing ``href={`/users/${$id}`}`` and expecting updates: the template reads `$id` once. Pass a function.
