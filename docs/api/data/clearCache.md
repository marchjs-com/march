`clearCache()` throws away every piece of data that `query()` has cached, for all keys at once. Use it when the cached
data must not be seen any more, typically on **sign-out** or when switching accounts, so the next person on the same
device never sees the previous person's data flash on screen.

## When to use

- Sign-out, account or tenant switch, "delete my data".
- Refreshing **some** data after a change: `invalidate(prefix)` (it also refetches the queries that are on screen).
- Re-reading one query: `query.refetch()`.

## How it works

`query()` keeps a shared cache from a key to the last result (and to a request that is still running). `clearCache()`
empties that map. Effects on the queries that exist right now:

- Queries that are on screen keep the data they already show and do **not** refetch by themselves; they simply
  find nothing cached the next time they run (key change, focus refetch, `refetch()`).
- A request already in flight keeps running and, when it finishes, stores its result again.
- New queries created afterwards start from nothing and fetch.

So to clear the screen as well, do something that rebuilds the queries (navigate away, render a different branch) or call
`refetch()` on them, and clear the cache **before** that.

## Returns

`void`.

## Example

```ts
import { clearCache, setAccess } from "march/data";
import { navigate } from "march/router";

export async function signOut() {
  await fetch("/api/sign-out", { method: "POST" });
  setAccess(null);   // forget who the person was
  clearCache();      // forget what they had loaded
  await navigate("/login");
}
```

## Common mistakes

- Expecting visible queries to blank out or reload: they keep their data until they run again.
- Using it to refresh after a mutation: it drops everything; `invalidate("users")` is targeted and refetches.
