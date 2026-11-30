`appBaseUrl()` returns the app's root folder as a `URL` object: the folder that holds `index.html`, `assets/`, `themes/`
and your public files. The address always ends with `/`. It is the single answer that the router, the chunk preloader,
theme stylesheets and public-file helpers all use, so an app works at the domain root, in a sub-folder
(`example.com/app/`), from `file://` and inside an iframe alike. It returns `null` outside a browser.

## When to use

- You need the root as a real `URL` to resolve several files, compare origins, or read `.origin` / `.pathname`.
- Only the path: `appBase()`.
- One file's full address: `appUrl("path")`, which uses this function for you.
- Moving or overriding the root: `setAppBase()`.

## How it works

The first call works out the root and keeps it; later calls return the same `URL` object (copy it before changing it).
Order of detection: a value from `setAppBase()`, a `<base href>`, the `<meta name="march-base">` that `march build`
wrote, the folder above the entry script when that script is in `assets/`, and finally the domain root (http) or the
page's folder (`file://`). A relative `<meta>` or script address is read against the address the document was **loaded
from**, so a later `pushState` by the router does not shift the root.

The result is cached only once the document can answer (`document.querySelector` exists); before that, each call
re-detects. `_resetAppBase()` clears it. If the address cannot be built it returns `null`.

## Returns

`URL | null`: `null` when there is no `location` (server, worker without one) or detection failed.

## Example

```ts
import { appBaseUrl } from "march/base";

const root = appBaseUrl();             // URL { href: "https://example.com/app/" }
if (root) {
  const logo = new URL("media/logo.svg", root); // https://example.com/app/media/logo.svg
  console.log(root.origin, root.pathname, logo.href);
}
```

## Common mistakes

- Not handling `null` in code that may run on the server.
- Mutating the returned `URL`: it is shared; build a new one with `new URL(x, root)`.
- Resolving paths against `location.href`: that depends on the current route; use the root.
