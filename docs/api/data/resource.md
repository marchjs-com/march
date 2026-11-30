`resource(fn, options?)` is `query()` **without a cache key**: a reactive async value that is never cached and never
shared. Each call to `resource` makes its own, independent request and holds its own data, loading and error state.
Use it for one-off data tied to the component that owns it.

## When to use

- Data that must not be shared or cached: a one-time token, a generated report, a result tied to this component.
- A request whose inputs are signals read inside the function: it re-runs when they change.
- The same data wanted in several places, shown instantly from cache, or refreshed by `invalidate`: `query` with a `key`.

## How it works

It calls `query(fn, { ...options, key: undefined })`, so everything about `query` applies except caching and
key-based sharing:

- Signals your function reads **before its first `await`** are tracked; when one changes, the previous request is aborted
  and the function runs again. Anything read after an `await` is not tracked.
- The function receives `{ signal }`; pass it to `fetch`.
- The returned value has the same shape as `query`: `r()`, `r.loading()`, `r.error()`, `r.refreshing()`, `r.state()`,
  `r.refetch()`, `r.mutate()`, `r.data`.
- Retry, `poll`, `refetchOnFocus`, `enabled`, `initial` and `onError` work as in `query`. `staleTime` and `keep` have no
  effect, since there is no cache to be fresh or stale.
- `invalidate()` does not reach it (it has no key).
- Everything is disposed with the owner (component).

## Parameters

- `fn` — `({ signal }) => value | Promise<value>`.
- `options` — as for `query`, except `key`.

## Returns

A `Query<T>`.

## Example

```tsx
import { resource } from "march/data";

export function Weather(props: { city: string }) {
  // re-runs by itself when props.city changes (the read happens before the first await)
  const weather = resource<{ temp: number }>(async ({ signal }) => {
    const res = await fetch(`/api/weather?city=${encodeURIComponent(props.city)}`, { signal });
    return res.json();
  }, { refetchOnFocus: false });

  return <p>{() => (weather.loading() ? "Loading…" : `${weather()?.temp}°C in ${props.city}`)}</p>;
}
```

## Common mistakes

- Expecting two `resource` calls with the same function to share one request: they do not; use `query` with a key.
- Reading a signal after `await` and expecting a re-run.
- Expecting `invalidate("x")` to refresh it.
