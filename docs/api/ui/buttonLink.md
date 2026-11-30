`buttonLink(attrs, to, body)` draws a button-styled control as a link instead of a `<button>`. `Button` and `IconButton`
call it when you give them `href`. It chooses between two kinds of link:

- the **router's `Link`**, when the app includes `march/router` and the address is a route inside the app
  (`"/settings"`). Clicking it changes the page on the client, without a reload;
- a **plain `<a>`**, when the address is external (it starts with a scheme such as `https:` or `mailto:`, or with
  `//`), or when the app has no router at all. The browser then follows the link normally.

The router is bound late (`routerLink()` in `dom/link`), so a Button with `href` does not pull the router into a bundle
that does not use it.

It is an internal building block exported for component authors who draw their own button-like control. In app code
use `<Button href="…">` or `<IconButton href="…" label="…">`.

## Parameters

- `attrs` — the attributes for the element (`class`, `aria-*`, handlers…). They go to the `Link` or the `<a>`.
- `to` — the address: a `ButtonHref` (an app route or `scheme:…` string) or an accessor for it. The `href` attribute
  stays live.
- `body` — the content of the link (icon, label).

## Returns

The rendered node: the router `Link`'s output or an `<a>` element.

## Example

```tsx
import { buttonLink } from "march/ui";

function TileLink(props: { href: string; title: string; active?: boolean }) {
  // same internal / external choice as Button href; the class stays live
  return buttonLink({ class: () => (props.active ? "tile is-active" : "tile") }, () => props.href, <strong>{props.title}</strong>);
}
```

## Common mistakes

- Switching `to` between an internal route and an external address at run time: the kind of element is chosen once,
  when it is created (the address itself stays live). Render a new element when the kind changes.
- Expecting `disabled` to work on the result: a link has no disabled state.
