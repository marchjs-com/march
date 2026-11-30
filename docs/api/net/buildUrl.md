`buildUrl(url, params?, query?)` turns a URL template plus values into a finished URL string. It fills `:name`
placeholders in the path and appends a query string, encoding every value. `Net` uses it for every request; call it
yourself when you need the same address outside a request (a link, an `<img src>`, a download button, a cache key).

## Parameters and returns

- `url` — the path or URL, with optional `:name` placeholders (`"/users/:id/posts"`). A placeholder is a colon followed by a
  letter or underscore and word characters.
- `params` — values for the placeholders: `{ id: 7 }`. Each value is passed through `encodeURIComponent`. A placeholder with
  no value (missing, `null` or `undefined`) is left in the URL as written.
- `query` — an object for the query string. Values that are `null`, `undefined` or `""` are skipped. An array repeats the key
  (`{ tag: ["a", "b"] }` gives `tag=a&tag=b`). Keys and values are encoded. If the URL already contains `?`, parameters are
  appended with `&`.
- Returns the string. It never validates the URL and does not add `baseUrl` (that happens in `net.normalize()`).

## Example

```ts
import { buildUrl } from "march/net";

buildUrl("/users/:id/posts", { id: 7 }, { page: 2, tag: ["a", "b"], q: "" });
// "/users/7/posts?page=2&tag=a&tag=b"

buildUrl("/search?lang=tr", undefined, { q: "çay & kahve" });
// "/search?lang=tr&q=%C3%A7ay%20%26%20kahve"

// A download link that uses the same address as the API call
export const csvHref = (projectId: string) => buildUrl("/api/projects/:id/export", { id: projectId }, { format: "csv" });
```

## Common mistakes

- Putting an unencoded value into the path yourself: pass it in `params` so slashes and spaces are encoded.
- Expecting `0` or `false` to be skipped: only `null`, `undefined` and empty string are dropped.
- Expecting nested objects in `query` to expand: values are converted with `String()`, so `{ a: { b: 1 } }` gives
  `a=%5Bobject%20Object%5D`. Flatten first.
