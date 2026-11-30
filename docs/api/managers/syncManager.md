`syncManager` is the handle on the sync manager itself: the lazily created singleton behind `sync()`,
`configureSync()` and `disposeSync()`. Use it when you need the lifecycle (is it running, what are its options) and not
the queue.

## When to use

- Checking `alive()` before touching the queue, so a status badge does not start the manager (and its flush of old
  items) just by existing.
- Changing options at runtime: `syncManager.configure({ retry: { count: 3 } })`.
- Code that should follow a restart: `get()` tracks a version signal, so an effect calling `syncManager.get()` runs again
  after `configure()` or `dispose()`.
- For queueing writes, use `sync()`.

## How it works

The manager holds a config (defaults: the app's `net`, `storageKey: "m.sync"`, retry `{ delay: 1000, factor: 2, max:
60000, count: 8 }`, `timeout: 15000`) and at most one live `Sync` instance. `get()` creates it on first call in its own
reactive root; the instance then loads the stored queue and starts flushing when online. `configure(partial)` merges
options (the `retry` object is replaced as a whole, not merged) and disposes the live instance; items stay in
`localStorage` and the next `get()` picks them up again. `dispose()` stops the retry timer and the online watcher; it
does not clear the queue. Start and dispose are reported as `sync:start` and `sync:dispose`.

## Returns

`{ name: "sync", get(), alive(), configure(partial), config(), dispose() }`.

## Example

```ts
import { syncManager, sync } from "march/managers";

// Give up sooner in a kiosk app, and keep nothing on disk
syncManager.configure({ storageKey: null, retry: { delay: 500, factor: 2, max: 5000, count: 4 } });

// A status dot that does not start the manager by itself
const hasOutbox = (): boolean => syncManager.alive() && sync().pending() > 0;
```

## Common mistakes

- Passing a partial `retry` (`{ count: 3 }`): the whole object is replaced, so `delay`, `factor` and `max` become
  `undefined`. Pass all four fields.
- Calling `configure()` and expecting the queue to be emptied: only `sync().clear()` does that.
