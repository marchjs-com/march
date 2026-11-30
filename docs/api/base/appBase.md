`appBase()` returns the **path part of your app's root address**, without a trailing slash: `"/app"` when the app is
served from `example.com/app/`, and `""` (an empty string) when it lives at the domain root. It answers "under which
folder does my app live?", whatever route the page currently shows.

## When to use

- Building a path string by hand that must stay inside the app's folder, for example to compare it with
  `location.pathname` or to prefix a path you send to a service worker.
- You need the **full URL** of a file: use `appUrl("media/photo.jpg")`. You need the root as a `URL` object:
  `appBaseUrl()`.
- Navigating inside the app: `navigate("/users/42")` and `<Link href>` add the base for you; do not add it yourself.

## How it works

It calls `appBaseUrl()` (which finds the root once and caches it) and returns its `pathname` with the final `/`
removed. Outside a browser, where no root can be known, it returns `""`.

The root is found in this order, first match wins:

1. a value you set with `setAppBase()`;
2. a `<base href>` element in the page;
3. the base `march build` wrote into `index.html` as `<meta name="march-base">` (from `base` in `march.config.js` when
   it is a path such as `"/app/"`);
4. the folder above the entry script, when that script sits in an `assets/` folder (`march build` puts it there);
5. otherwise the domain root (`/`) for http(s), or the page's own folder for `file://`.

So the same build works at the domain root, in a sub-folder, from files and inside an iframe, with no setting.

## Returns

A `string`: `""` at the root, otherwise a path starting with `/` and without a trailing `/`.

## Example

```ts
import { appBase, appUrl } from "march/base";

// app served from https://example.com/app/
appBase();                 // "/app"
appUrl("media/photo.jpg"); // "https://example.com/app/media/photo.jpg"

// is the current page inside the app's "settings" area?
const inSettings = location.pathname.startsWith(`${appBase()}/settings`);
```

## Common mistakes

- Concatenating it with a relative path (`appBase() + "media/a.jpg"`): there is no slash between them. Use `appUrl`.
- Assuming a trailing slash: there is none, so `""` and `"/app"` both work in `${appBase()}/x`.
- Hard-coding `"/app"` in the source: it breaks as soon as the app moves; ask `appBase()`.
