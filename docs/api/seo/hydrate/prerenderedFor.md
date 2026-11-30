`prerenderedFor()` answers one question: does the address bar show the route that `march build` prerendered into this
element? It is tiny and has no router dependency, so an entry file can ask it before loading anything else and drop stale
markup at once. `hydrate()` calls it; you rarely need it yourself.

## When to use

- A custom start-up that must decide between "keep the prerendered HTML" and "clear it and render" before the router
  chunk is loaded.
- Otherwise use `hydrate()`, which does this check for you.

## How it works

The prerendered element carries `data-m-prerender`: `"#/x"` for a hash-routed page, or `"/x"` for a history-routed one.
The function compares that value with `location`:

- Hash form: the part of `location.hash` after `#` (query removed) must equal the route; the empty hash counts as `/`.
- Path form: if the address has a hash route (`#/…`) or a `?m-path=` parameter (the 404-fallback), the answer is
  `false`: those addresses name another route. Otherwise the path, with the app's base removed (`appBase()`, so an app in
  a sub-folder works), must equal the route.
- A trailing slash and `/index.html` are ignored on both sides.

It returns `false` when the element has no `data-m-prerender` or there is no `location` (server).

## Parameters

- `el` — the element that may hold prerendered HTML.

## Returns

`true` when the content in `el` matches the current URL, otherwise `false`.

## Example

```ts
import { prerenderedFor } from "march/seo/hydrate";

const root = document.getElementById("app")!;
if (root.hasAttribute("data-m-prerender") && !prerenderedFor(root)) {
  // The URL shows another route than the one baked into the HTML: do not let it flash
  root.replaceChildren();
}
```

## Common mistakes

- Calling it after the router has changed the URL: it compares with the address at call time, not with what was built.
- Passing a different element than the one `march build` marked.
