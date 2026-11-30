`rateLimit()` returns the rate-limit manager's instance: one place for the three ways of slowing calls down. Debounce
("wait until the user stops typing"), throttle ("at most once every 100 ms") and quotas ("3 exports per minute, shared
by the whole app"). Timers are cleaned up with the component that created them, and the waiting state is reactive, so
the UI can show "saving..." or "try again in 12 s".

## When to use

- Search-as-you-type or autosave: `debounce`.
- Scroll, resize or pointer-move handlers: `throttle`.
- A limit that must hold across the whole app or be shown to the user: `quota` or `limit`.
- A server told you to slow down (429 with Retry-After): `pause`.

## How it works

`debounce(fn, ms, opts?)` and `throttle(fn, ms, opts?)` return a function with extras (`Limited`): `cancel()` drops a
waiting call, `flush()` runs it now, and `pending()` is a reactive boolean that is true while a call waits. If you create
them while a component or effect is running, the waiting call is cancelled when that owner is disposed.

- Debounce runs `fn` with the last arguments after `ms` of silence. `leading: true` also runs at the start of a burst;
  `maxWait` forces a run at least that often during a long burst.
- Throttle runs at most once per `ms`. By default it runs on the first call (`leading`) and once more after the window
  with the latest arguments (`trailing`); either can be turned off.
- `quota(key, { limit, per })` is a sliding window: at most `limit` units in the last `per` (ms or `"10s"`, `"1m"`,
  `"1h"`). Quotas are shared by key: the first call for a key fixes its options, later calls return the same quota.
  `take(n = 1)` uses units and returns `false` when over the limit or paused; `remaining()` is reactive and goes up again
  by itself as time passes; `resetIn()` is ms until a unit is free; `reset()` clears it.
- `limit(key, opts, fn)` wraps `fn` so it runs only while the quota has room, and returns `undefined` otherwise.
- `pause(key, ms)` holds every quota whose key is `key` or starts with `key:` (so `pause("api", 30_000)` holds
  `"api:/export"` too).
- `quotas()` lists the quotas in use. Events: `rate:take`, `rate:blocked`, `rate:reset`, `rate:pause`.

## Example

```tsx
import { rateLimit } from "march/managers";

export function Search() {
  const r = rateLimit();
  let $query = "";
  const run = r.debounce((q: string) => fetch(`/api/search?q=${encodeURIComponent(q)}`), 300);
  const exportQ = r.quota("export", { limit: 3, per: "1m" });

  return (
    <>
      <input on:input={(e) => { $query = e.currentTarget.value; run($query); }} />
      <span>{run.pending() ? "searching..." : ""}</span>
      <button
        on:click={() => (exportQ.take() ? startExport() : alert(`Try again in ${Math.ceil(exportQ.resetIn() / 1000)} s`))}
      >
        Export ({exportQ.remaining()} left)
      </button>
    </>
  );
}
```

## Common mistakes

- Creating a debounced function inside a handler or on every render: each call is a new timer. Create it once.
- Expecting a second `quota("x", { limit: 10, ... })` to change the first one: options are fixed by the first call.
- Using a quota as security: it is in memory, per tab; the server must enforce limits.
