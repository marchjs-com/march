`cache(options?)` is a middleware that remembers GET responses in memory and serves them again, using the
stale-while-revalidate idea: show what you already have immediately, and refresh it quietly in the background when it has
become old. It makes navigating back to a page, reopening a dialog or re-running the same query feel instant, and cuts
requests the server does not need to see twice.

## When to use

- Reads that change slowly (profile, settings, lists) where showing 5-minute-old data first is fine.
- You already use `Api` endpoints with `cache: "5m"` and want that to take effect: **the option does nothing until `cache()`
  is installed**.
- Not for data that must always be fresh (balances, live state); leave out `cache` on those calls or use a short time.

## Parameters

`cache({ maxEntries?, maxAge? })`:

- `maxEntries` — how many responses to keep, default 200. The oldest is dropped when the limit is exceeded.
- `maxAge` — the hard limit after which an entry is never served, as ms or `"30s" / "5m" / "1h" / "1d"`. Default `"1d"`.

Each request opts in with the request option `cache` (freshness, same units, for example `cache: "5m"`). Without it the
request is not cached. Only GET requests are cached, and only responses with `ok`.

## How it works

For a cacheable request the key is the request's `key` (method + url + query) unless `meta.cacheKey` is set:

1. **Fresh** (younger than `cache`): the stored response is returned immediately with `from: "cache"` and no network call.
2. **Stale** (older than `cache` but younger than `maxAge`): the stored response is still returned at once, and a background
   request refreshes the entry (`policy: "dedupe"`, errors are swallowed and not reported). When it finishes,
   `net:revalidate` fires, and queries built from `Api` endpoints refetch.
3. **Missing or too old**: the request goes to the network and its successful response is stored.

`net.invalidate(prefix)` removes entries whose category or key starts with `prefix`; `invalidates: ["users"]` on a write
does the same after success. The store lives in `net.store`, so each `Net` has its own cache and it is lost on reload.

## Example

```ts
import { net, cache } from "march/net";

net.use(cache({ maxEntries: 100, maxAge: "1h" }));

// First call hits the network. Calls within 5 minutes return instantly from memory.
// After 5 minutes: the old data is returned immediately and refreshed in the background.
const profile = await net.get<Profile>("/api/me", { category: "profile", cache: "5m" });

// A write clears the cached profile so the next read is fresh
await net.patch("/api/me", { name: "Ada" }, { invalidates: ["profile"] });

// Know when a background refresh finished
net.on("net:revalidate", ({ ctx }) => console.debug("refreshed", ctx.req.url));
```

## Common mistakes

- Installing `cache()` and forgetting the per-request `cache` option: nothing is cached.
- Caching per-user data without clearing it on sign-out: call `net.store.clear()` or `net.invalidate(category)`.
- Expecting the header `Accept-Language` or `Authorization` to separate entries: the key ignores headers. Use `meta.cacheKey`.
- Reading `res.from` and assuming the data is current: `"cache"` can be stale while the refresh is running.
