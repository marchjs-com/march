`configureSync` sets how the sync manager stores and retries the user's changes that could not be sent. The manager
(`sync()`) keeps a persistent queue of writes (POST, PUT, DELETE…). When the connection is back it sends them through
`net`, in order, with growing waits between retries and an `Idempotency-Key` header per item, so a server that sees a
retried write does not apply it twice. Reads stay with `net`; this is for what the user changed.

## When to use

- You use `net` instances other than the default one (a different base URL or auth): pass it as `net`.
- You want a different retry rhythm: start delay, growth, maximum wait, or number of tries.
- The queue should not survive a reload (`storageKey: null`) or use another key.
- Queueing and flushing with the defaults needs no configuration.

## How it works

`configureSync(config)` merges the options and disposes the live manager (listeners and timers removed); the next
`sync()` call builds a new one, which reads the saved queue and sends what is due. `enqueue(req)` adds an item and
sends at once when online. The item is sent with `offline: "fail"`, no `net` retry of its own and the configured
timeout; a failure schedules the next try after `delay` ms (then times `factor` for each further failure), capped at `max`. After `count` tries, or on a
4xx answer (except 408 and 429, which are retried), the item is marked `failed` and stays in the queue until you
`retry(id)` or `remove(id)`. `status()` is `"idle"`, `"syncing"`, `"offline"`, `"waiting"` or `"error"`.

## Parameters

- `config.net` — the `Net` instance used to send. Default `null`: the app's `net`.
- `config.storageKey` — `localStorage` key of the queue; `null` keeps it in memory (lost on reload). Default
  `"m.sync"`.
- `config.retry` — `{ delay, factor, max, count }`: first wait, growth factor, longest wait (ms) and tries before giving
  up. Default `{ delay: 1000, factor: 2, max: 60000, count: 8 }`. Give the whole object.
- `config.timeout` — per-request timeout, ms. Default `15000`.

## Returns

Nothing (`void`).

## Example

```ts
import { configureSync, sync } from "march/managers";

configureSync({ retry: { delay: 2000, factor: 2, max: 120_000, count: 5 } });

// The note is saved locally in the UI at once; the server gets it now or when we are back online
sync().enqueue({ url: "/api/notes", method: "POST", body: { text: "Buy milk" } });

const label = () => (sync().pending() > 0 ? `${sync().pending()} waiting` : "All saved");
```

## Common mistakes

- Giving a partial `retry` such as `{ count: 3 }`: the object replaces the default, so the other fields are missing.
- Queueing writes the server cannot repeat safely without honouring `Idempotency-Key`.
- Using it for reads: use `net` for those.
