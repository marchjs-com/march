`disposeCache()` shuts the app cache down. The cache keeps computed or fetched values in memory with a time to live,
tags and stale-while-revalidate. `disposeCache()` empties it, stops it following other layers, and forgets the instance.
It returns nothing.

## When to use

- Logging out: cached data of the previous user must not be shown to the next one.
- Test clean-up.
- Dropping everything after a schema change: you can also use `appCache().clear()`, which keeps the instance and its
  hit/miss counters.
- Changing `maxEntries`, `ttl` or `staleFor`: **configureCache** disposes for you.

## How it works

When an instance is alive it detaches every hook added with `follow(...)` (for example the link to `net`'s
`onInvalidate`), then clears all entries and the table of loads in progress. Counters (`stats()`) start from zero in the
next instance. A load that was already running still finishes, but its result goes to the old instance and is not
visible from the new one. After the next `appCache()` call you must call `follow(onInvalidate)` again if you want
`net.invalidate(...)` to clear this cache.

## Example

```ts
import { appCache, disposeCache } from "march/managers";
import { onInvalidate } from "march/net";

appCache().follow(onInvalidate);
appCache().set("user:42", { name: "Ada" }, { ttl: "5m", tags: ["users"] });

async function logout() {
  await api.post("/logout");
  disposeCache();                       // nothing of this user stays in memory
  appCache().follow(onInvalidate);      // the new instance has to follow net again
}
```

## Common mistakes

- Forgetting to call `follow(...)` again: `net.invalidate()` no longer reaches the cache.
- Treating it as "refresh": it drops values, it does not reload them. Use `wrap(key, load)` to fetch again.
