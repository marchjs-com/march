`setMeta({ title, description })` sets the page's title (`document.title`, the browser tab and history text) and its
`<meta name="description">` tag, using plain DOM calls. It is the small, dependency-free way to name the page when you
do not need the full head management of `march/seo`.

## When to use

- A page whose title depends on data it has just loaded (`setMeta({ title: user.name })`).
- A static title or description per route: set `title` on the route (or a `title` / `meta.description` export on the
  page) and the router calls `setMeta` for you on each navigation.
- Open Graph, canonical links, JSON-LD, per-route `<link>` tags: `march/seo` (`installSeo`, `useHead`).

## How it works

It is a one-shot write, not reactive: call it again when the value changes (inside an effect if it follows a signal).

- `title` — written to `document.title` only when it is a non-empty string. Leaving it out, or `""`, keeps the title.
- `description` — when it is given (even `""`) the `<meta name="description">` element is found or created in
  `<head>` and its `content` set. Leaving it out does not touch it.
- Outside a browser (no `document`) it does nothing.

The router itself calls it after each navigation with the route's resolved title and `meta.description` (if a string),
but not for routers with their own address (`memoryHistory`).

## Parameters

- `title` — the new document title.
- `description` — the new meta description.

## Example

```tsx
import { effect } from "march";
import { setMeta } from "march/router";

export default function Product(props: { params: { id: string } }) {
  let $name = "";
  // load the product, then keep the tab title in step with it
  fetch(`/api/products/${props.params.id}`).then((r) => r.json()).then((p) => { $name = p.name; });
  effect(() => { if ($name) setMeta({ title: `${$name} | Shop`, description: `Details of ${$name}` }); });
  return <h1>{$name}</h1>;
}
```

## Common mistakes

- Expecting it to follow signals by itself: call it inside an effect.
- Clearing the title with `""`: it is ignored; set a real title.
- Using it for social cards or canonical URLs: those need `march/seo`.
