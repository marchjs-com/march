`cacheManager` is the lifecycle handle of the app cache. The cache is one shared instance, created lazily and configured
globally; `cacheManager` holds that instance. Application code normally calls `appCache()` to use the cache and
`configureCache()` to set options; `cacheManager` is for checking and controlling the instance itself.

## When to use

- Storing and reading values: `appCache()`. Setting options: `configureCache`.
- Checking whether the cache exists yet, reading the resolved configuration, or shutting it down in a test:
  `cacheManager`.

## Members

- `name`: `"cache"`, the prefix of manager events (`cache:start`, `cache:dispose`).
- `get()`: the instance (what `appCache()` returns), created now if needed.
- `alive()`: whether an instance exists.
- `config()`: current options with defaults: `maxEntries` 500, `ttl` `"5m"`, `staleFor` `"1h"`.
- `configure(partial)`: merge options. A live cache is disposed, which **empties it** and detaches `follow` hooks.
- `dispose()`: shut it down: entries, in-flight loads and follow hooks are dropped; the next `appCache()` starts empty.

## Example

```ts
import { appCache, cacheManager, configureCache } from "march/managers";

configureCache({ maxEntries: 200, ttl: "30s" });
appCache().set("rates", { usd: 1 });

console.log(cacheManager.alive());               // true
console.log(cacheManager.config().maxEntries);   // 200

// Sign-out: forget everything that was fetched for the user
cacheManager.dispose();
console.log(appCache().has("rates"));            // false: a new, empty cache
```

## Common mistakes

- Holding the result of `appCache()` in a module variable and then calling `configureCache` or `dispose`: the variable
  points to a disposed cache. Call `appCache()` each time, or only configure at startup.
- Treating `dispose()` as harmless: it throws away every cached value.
