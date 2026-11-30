`fillPath(pattern, values)` builds a real path from a route pattern by putting values in its `:param` and `*wildcard`
places: `fillPath("/users/:id", { id: 7 })` gives `"/users/7"`. It is the safe way to write links to routes that have
params.

## When to use

- Linking to a parametrised route: `navigate(fillPath("/users/:id", { id }))`, so the value is escaped for you.
- Redirect tables: `redirects: { "/old/:id": "/new/:id" }` use it internally to carry the params over.
- Plain template strings (`` `/users/${id}` ``) are fine for simple ids; use `fillPath` when values can hold spaces,
  `?`, `#` or other special characters.

## How it works

Every `:name`, `:name?` or `*name` in the pattern (names are letters, digits and `_`) is replaced by the value for that
name in `values`, passed through `encodeURIComponent`; slashes (`%2F`) are kept as `/` so a wildcard value like
`"docs/a b"` becomes `docs/a%20b`. Numbers are converted with `String`. A name that is missing from `values` becomes an
empty string, which drops the optional parts. Trailing slashes are removed, and an empty result is `"/"`. The pattern's
literal segments are not touched.

## Example

```ts
import { fillPath, navigate } from "march/router";

console.log(fillPath("/users/:id", { id: 7 }));                       // "/users/7"
console.log(fillPath("/search/:q", { q: "a/b & c" }));                // "/search/a/b%20%26%20c"
console.log(fillPath("/docs/*rest", { rest: "guide/intro" }));        // "/docs/guide/intro"
console.log(fillPath("/shop/:cat?", {}));                             // "/shop"

void navigate(fillPath("/users/:id", { id: 42 }));
```

## Common mistakes

- Forgetting a value: the placeholder becomes empty and the path may match a different route.
- Encoding the value yourself first: it is encoded twice. Pass the raw value.
- Using it for query strings: it only fills the path. Add `?…` yourself or use `setQuery`.
