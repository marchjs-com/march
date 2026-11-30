`configureCache` sets the options of the app cache: how many entries it keeps, how long a value counts as fresh and how
long an expired value may still be served while it is refreshed. Call it once at startup, before the first `appCache()`
use. The options are merged into the current ones.

## Parameters

`configureCache(config: Partial<CacheConfig>)`:

- `maxEntries` (number, default `500`): when the cache grows past this, the least recently used entry is dropped
  (`get`, `set` and `wrap` hits count as use).
- `ttl` (ms or `"30s"` / `"5m"` / `"1h"`, default `"5m"`): the freshness of an entry stored without its own `ttl`.
  `0` means it never expires.
- `staleFor` (same format, default `"1h"`): how long after expiry an entry is kept so `wrap(..., { swr: true })` and
  `peek` can still use it. After that it is dead.

## How it works

It calls `cacheManager.configure`, which merges the options and disposes a live cache. That **empties the cache** and
drops the hooks added by `follow`. The next `appCache()` creates a new cache with the new options. So configure at
startup, not while the app holds data you need.

## Example

```ts
import { configureCache, appCache } from "march/managers";

// A dashboard: short freshness, but show old numbers for up to a day while refreshing
configureCache({ maxEntries: 1000, ttl: "30s", staleFor: "1d" });

appCache().set("kpi", { sales: 120 });             // fresh for 30 s
appCache().set("logo", "…", { ttl: 0 });           // never expires
```

## Common mistakes

- Calling it after filling the cache: everything is dropped.
- Writing a duration the parser cannot read (`"5 minutes"`): it counts as `0`, which means **never expires**. Use a
  number of milliseconds or `ms`, `s`, `m`, `h`, `d` units (`"500ms"`, `"30s"`, `"1d"`).
