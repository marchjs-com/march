`appUrl(path)` turns a path inside your app (a public file such as `media/photo.jpg`, or an app path) into a full URL
under the app's root. The result does not depend on which route the page shows: on `/users/42/edit` a plain
`<img src="media/photo.jpg">` would look for `/users/42/media/photo.jpg`, while `appUrl("media/photo.jpg")` always
gives `https://example.com/app/media/photo.jpg` (or the matching address at the domain root, in a sub-folder, from
`file://`).

## When to use

- `src` / `href` of images, fonts, downloads and other public files you reference from code.
- Paths handed to `fetch`, workers or `new Audio(...)` that must point into the app.
- Not needed for `<Link href>` and `navigate()`: the router adds the base itself.
- Not for another site's file: full URLs pass through untouched, so using it there is harmless but useless.

## How it works

1. If `path` already is an address of its own it is returned unchanged: it starts with a scheme (`https:`, `data:`,
   `blob:`, `mailto:` …), with `//` (protocol-relative) or with `#` (a fragment).
2. Otherwise leading `./` and `/` are removed: a leading slash means **the app root**, not the domain root, so
   `appUrl("/media/a.jpg")` and `appUrl("media/a.jpg")` are the same.
3. The remainder is resolved against `appBaseUrl()` and the full `href` is returned.
4. When no root can be found (no browser) the cleaned relative path is returned.

The root is cached, so calling it in a loop is cheap.

## Parameters

- `path` — a file or app path, with or without a leading `/`.

## Returns

A `string`: the full URL, or the input unchanged for absolute addresses.

## Example

```tsx
import { appUrl } from "march/base";

export function Avatar(props: { name: string }) {
  // works on every route and in any sub-folder
  return <img src={appUrl(`media/avatars/${props.name}.jpg`)} alt={props.name} />;
}

appUrl("https://cdn.example.com/a.png"); // unchanged
appUrl("#section");                      // unchanged
```

## Common mistakes

- Expecting `"/media/a.jpg"` to mean the domain root: here it means the app root.
- Passing a query or hash with the file: it is kept as part of the path text; build it before calling.
- Using relative `src` strings and testing only on the home route.
