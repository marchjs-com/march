`configure(options)` changes the **global defaults** of March's data layer, the settings every `query()` and `mutation()`
uses unless it says otherwise. You call it once at start-up to decide, for the whole app, how many times to retry, how
fresh data counts, and what to do with errors.

## When to use

- App-wide behaviour: a toast for every failed request, no automatic retry, always refetch on focus.
- Behaviour for **one** query or mutation: pass the same option (`retry`, `staleTime`, `refetchOnFocus`, `onError`) in
  that call's options; they win over the defaults.

## How it works

It merges the given keys into one shared object (`Object.assign`); keys you omit keep their value. The defaults are read
when a query runs, so call it **before** your first query.

- `retry` — extra attempts after a failed request. Default `2`.
- `retryDelay` — wait before the first retry in ms; it doubles each time (300, 600, 1200 …). Default `300`.
- `staleTime` — how long (ms) a cached result counts as fresh: while fresh it is shown without a request. Default `0`
  (always refetch in the background).
- `cacheTime` — how long (ms) cached data may stay once it is older than that and no mounted query uses it (default
  5 minutes). Such entries are dropped before the next request; data a query on screen shows, and requests in flight,
  are kept. `clearCache()` and `invalidate()` drop entries at once.
- `refetchOnFocus` — refetch when the window regains focus or the tab becomes visible. Default `true`.
- `isRetryable` — `(error) => boolean` replacing the built-in rule. The built-in rule retries network errors
  (`TypeError`), HTTP 408, 429 and 5xx, and errors marked `transient: true`; never an aborted request.
- `onError` — `(error, vars?) => void` called when a query or mutation fails and has no own `onError`.

## Parameters

- `options` — a partial `DataDefaults` object.

## Example

```ts
import { configure } from "march/data";
import { toast } from "march/ui";

// call once, before the first query()
configure({
  retry: 1,                     // one retry is enough for our API
  staleTime: 30_000,            // data younger than 30 s is not refetched
  refetchOnFocus: false,
  onError: (e) => toast.error(e instanceof Error ? e.message : "Request failed"),
});
```

## Common mistakes

- Calling it after queries already ran: they have already read the old defaults.
- Confusing `cacheTime` with `staleTime`: `staleTime` decides when data is refetched, `cacheTime` when unused data is
  thrown away.
- Setting `retry` for a mutation that is not safe to repeat: mutations do not retry.
