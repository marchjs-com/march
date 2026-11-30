`appCache()` returns the app's in-memory cache: a place to keep values that are expensive to get (a server response, a
heavy calculation) so the second request is answered instantly instead of repeated. It adds what a plain `Map` does
not: values expire after a time (TTL), the least recently used entries are dropped when it grows too big, entries can be
grouped with tags and thrown away together, and `wrap` makes sure that ten components asking for the same thing at the
same moment cause one request, not ten.

## When to use

- The same data is needed in several places or visited again soon: a user profile, exchange rates, a search result.
- You want one switch that refreshes related data after a change: tag entries, then `invalidate(tag)`.
- Persistent or offline storage: this cache lives in memory and is gone on reload. Use `storage()` or the `db` module.
- Plain request caching with `net`: `net` has its own request cache; `follow(onInvalidate)` links the two so that
  `net.invalidate("users")` clears both.

## How it works

`appCache()` creates the one shared instance on first call. Entries have a **value**, a **time of storage**, a **ttl**
and **tags**. An entry is *fresh* while it is younger than its ttl, *stale* for `staleFor` after that (default one
hour), then dead. A ttl of `0` never expires. The ttl is milliseconds or a string like `"30s"`, `"5m"`, `"1h"`.

- `set(key, value, { ttl?, tags? })`: store and return the value. Past `maxEntries` (500) the least recently used entry
  is evicted.
- `get(key)`: the fresh value, or `undefined` (a miss; a dead entry is removed). A hit makes the entry most recently
  used. A stale entry is not returned by `get`.
- `peek(key)`: fresh **or stale** value without counting a hit (for devtools).
- `has(key)` / `delete(key)` / `clear()`.
- `wrap(key, load, { ttl?, tags?, swr? })`: returns the cached value, or calls `load` (sync or async), stores the
  result and returns it. While a load for the key is running, other calls share it. With `swr: true` a stale value is
  returned at once and refreshed in the background (a failed refresh is reported on the manager channel, not thrown).
  Errors from `load` reject and are not cached.
- `invalidate(tagOrPrefix)`: removes entries that have that tag **or** whose key starts with that text; returns how
  many.
- `follow(hook)`: connect another layer's invalidation hook (see the example); returns `off`.
- `stats()` and `entries()` are reactive (hits, misses, sets, evictions, size; per entry age, ttl, stale, hits) and
  update in a microtask, so they are safe to show in a panel.

## Example

```ts
import { appCache } from "march/managers";
import { net, onInvalidate } from "march/net";

const cache = appCache();
cache.follow(onInvalidate);                      // net.invalidate("users") now clears this cache too

export const loadUser = (id: string) =>
  cache.wrap(`users:${id}`, () => net.get(`/api/users/${id}`), {
    ttl: "1m",
    tags: ["users"],
    swr: true,                                   // show the stale copy while refreshing
  });

export const rename = async (id: string, name: string) => {
  await net.post(`/api/users/${id}`, { name });
  cache.invalidate("users");                     // by tag: drops every user entry
};
```

## Common mistakes

- Cache keys that omit a parameter (`"user"` instead of `` `users:${id}` ``): one user is served for everyone.
- Expecting `get` to return a stale value; use `wrap` with `swr: true` or `peek`.
- Putting secrets or per-user data in a cache shared by the whole page; clear it on sign-out with `clear()`.
- `invalidate("user")` also removes keys that merely start with `user` (like `"username:ada"`).
