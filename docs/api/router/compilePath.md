`compilePath(pattern)` turns a route pattern such as `"/users/:id"` into a matcher: a regular expression, the names of
the params, and a score that says how specific the pattern is. `createRouter` uses it for every route; you call it
yourself only to match paths with the router's own rules outside the router.

## When to use

- Building a tool that must understand the same patterns as the router (a link checker, a sitemap generator, a test):
  **compilePath** and then **matchRoute**.
- Matching the current address in an app: you do not need it; use `params()` and `route()`.

## How it works

A pattern is a path whose segments are one of:

- a literal (`users`): matches exactly that text (special characters are escaped);
- `:name`: one segment, any text except `/`; `:name?` makes the segment optional;
- `*name`: the rest of the path, including slashes, possibly empty (`*` alone names the param `rest`).

A trailing slash is optional in both the pattern and the path, and `"/"` matches the root. It returns
`{ pattern, keys, re, score }`: `keys` are the param names in order, `re` the compiled `RegExp` (its groups line up with
`keys`) and `score` adds 3 for each literal segment, 2 for each param and 1 for a wildcard. Routes are tried best score
first, so `/users/new` (6) beats `/users/:id` (5), which beats `/users/*rest` (4).

## Example

```ts
import { compilePath } from "march/router";

const c = compilePath("/users/:id/*rest");
console.log(c.keys);        // ["id", "rest"]
console.log(c.score);       // 3 + 2 + 1 = 6
console.log(c.re.exec("/users/42/posts/7")?.slice(1)); // ["42", "posts/7"]
```

## Common mistakes

- Reading `re` groups yourself: they are raw (not decoded). `matchRoute` decodes them for you.
- Using regular expression syntax in the pattern: only `:name`, `:name?` and `*name` are special.
