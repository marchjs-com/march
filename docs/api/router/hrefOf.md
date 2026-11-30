`hrefOf(to)` turns a route path into the string that goes into an `href` attribute, the way `<Link>` writes it. In
history mode the result is relative to the current address (`"../flow"`), so the link is correct under any base path
and still works when opened in a new tab or copied; in hash mode it is `"#/flow"`.

## When to use

- Rendering your own `<a>` that must behave like the router's links (a context menu "copy link", a custom card, an
  export): `<a href={hrefOf("/flow")}>`.
- Ordinary navigation: use `<Link>`, which calls `hrefOf` itself and also handles clicks.

## How it works

- Anything that is not a route is returned unchanged: a `#fragment`, an address with a scheme (`https:`, `mailto:`) or a
  `//host` address.
- With no router or in hash mode (including memory history and the file:// fallback): `"#" + to`.
- In history mode the router's `base` is put in front of `to`, then the path is made relative to the folder of the
  current page: shared leading folders are dropped and `../` steps up for the rest, with `./` if nothing is left.
  `?query` and `#hash` are kept as written. From `/app/motion/svg`, `hrefOf("/flow")` with base `/app` is `"../flow"`.
- The answer depends only on the current folder and the target, so it is cached until the folder changes; `<Link>`
  re-asks on every route change because the folder may have changed.

## Example

```tsx
import { hrefOf } from "march/router";

function ShareRow(props: { id: number }) {
  // the same href a <Link> would write; right under any base, also in a new tab
  const href = hrefOf(`/posts/${props.id}`);
  return <a href={href} target="_blank">Open in a new tab</a>;
}
```

## Common mistakes

- Using it for a client-side click: a plain `<a href={hrefOf(...)}>` reloads the page. Use `<Link>` for navigation
  without a reload.
- Storing the result: it is relative to where the page is now, so it is only right on that page's folder.
