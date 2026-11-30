`query` loads data from a server (or any async function) and gives it to your UI as a **reactive value** with its
loading and error states. You describe where the data comes from; March runs the request, caches the result, shares it
between components that ask for the same thing, retries transient failures, refetches when the window regains focus, and
cancels requests that are no longer wanted. It is the read side of March's data layer; `mutation` is the write side.

## When to use

- Showing server data in a component: a list, a profile, search results.
- Data that depends on signals (page number, filter): the query re-runs by itself when they change.
- Sending data (create, update, delete): **`mutation`**, then `invalidates` to refresh queries.
- A request without sharing or caching, started once from code: **`resource`**, or just `fetchJson`.

## How it works

`query(url)` fetches the URL as JSON and uses the URL as its cache key. `query(fn, options)` runs your async function,
which receives `{ signal }` (an `AbortSignal`; pass it to `fetch` so a stale request is cancelled).

The returned `Query` is callable: `users()` is the data (`undefined` until the first result, unless `initial` is given).
Its methods are reactive: `loading()`, `error()`, `refreshing()`, `state()` (`"loading" | "error" | "ready"`), and
`data` (the signal itself). Imperative: `refetch()` and `mutate(value | (prev) => next)` (sets data and the cache without a request).

- **Dependencies.** With `key`, March tracks the key function (`key: () => ["users", $page]`); your function runs
  untracked and results are cached by key. **Without a key**, signals your function reads before its first `await` are
  tracked and the query re-runs when they change; nothing is cached or shared.
- **Cache and sharing.** Queries with the same key share data and an in-flight request (one network call). A cached result is
  shown immediately. If it is older than `staleTime` it is refetched in the background and `refreshing()` is true
  (stale-while-revalidate); `staleTime` default is 0.
- **Key changes.** The new key loads (or reads the cache). With `keep: true` the old data stays and `refreshing()` is true;
  without it `loading()` becomes true and the old key's data is no longer shown (`initial`, or `undefined`, until the new
  result arrives).
- **Retry.** Failed requests retry `retry` times (default 2) with growing delays (300, 600 ms), only for transient
  failures: network errors, HTTP 408, 429, 5xx. Aborted requests are never retried and never reported.
- **Refresh.** `refetchOnFocus` (default true) refetches when the tab regains focus (at most once a second, and not when it
  is hidden). `poll` refetches every N ms while the tab is visible.
- **Cleanup.** When the owner (component) is disposed, the request is aborted and listeners and timers are removed.

## Options

- `key` — cache key: a string, JSON-serialisable value, or a function returning one.
- `initial` — data to show before the first result. `loading()` is still true until it arrives.
- `retry` — retry count (default from `configure`, 2).
- `staleTime` — ms a cached result counts as fresh (default 0).
- `refetchOnFocus` — default true.
- `poll` — interval in ms.
- `keep` — keep old data (as `refreshing`) when the key changes.
- `enabled` — `() => boolean`; while false nothing is fetched (and `loading()` is false). Tracked.
- `onError` — called with the error; overrides the global one from `configure`.

## Example

```tsx
import { query } from "march/data";
import { For, If } from "march";

type User = { id: number; name: string };

export function Users() {
  let $page = 1;
  // key is tracked: changing $page loads the new page; old pages stay cached
  const users = query<User[]>(({ signal }) =>
    fetch(`/api/users?page=${$page}`, { signal }).then((r) => r.json()),
    { key: () => ["users", $page], keep: true, staleTime: 30_000 });

  return (
    <section aria-busy={users.loading()}>
      <If when={users.error()}><p role="alert">Could not load users.</p></If>
      <ul>
        <For each={users() ?? []}>{(u) => <li>{u().name}</li>}</For>
      </ul>
      <button on:click={() => $page++} disabled={users.refreshing()}>Next page</button>
    </section>
  );
}
```

## Common mistakes

- Forgetting to pass `signal` to `fetch`: the request still finishes after the query moved on.
- Reading signals after an `await` in a key-less query: they are not tracked. Use `key`.
- Using the same key for different data: they share one cache entry.
- Expecting the old page to stay while the next one loads: only `keep: true` does that; otherwise the data is empty
  (or `initial`) until the new key answers.
