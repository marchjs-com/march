`disposeSync()` stops the offline write queue in this tab: the retry timer is cancelled, the "back online" watcher and the
status watcher are removed, and a send loop that is running stops after the request it is waiting for. The queue stays
saved, so nothing is lost.

## When to use

- In tests, to stop timers and watchers between cases.
- When the user signs out and nothing more should be sent for them from this tab. Call `sync().clear()` first if the queued
  writes must be dropped too, because the saved queue would otherwise be sent by the next session.
- To change `retry`, `timeout` or `net`, use `configureSync(...)`; it disposes for you.

## How it works

`sync()` returns the queue manager (a lazily created singleton, see `defineManager`). Writes you add with
`enqueue({ url, method, body })` are stored in `localStorage` (key `m.sync` by default) and sent in order through `net`
with an `Idempotency-Key`. Disposing marks the instance as no longer alive, clears the timer that wakes the next retry,
stops the effects that react to `net.online()` and to the status, forgets the instance and emits `sync:dispose` on the
`managers` channel.

Because the queue lives in storage, the next call to `sync()` creates an instance that loads it and, if the app is
online, starts sending again at once. Items that already failed (a 4xx answer, or too many tries) stay marked as failed.

## Returns

`void`.

## Example

```ts
import { sync, disposeSync } from "march/managers";

sync().enqueue({ url: "/api/notes", method: "POST", body: { text: "Buy milk" } });

export function signOut(): void {
  sync().clear(); // forget what has not been sent (decide this on purpose)
  disposeSync(); // and stop the timers and watchers
}
```

## Common mistakes

- Expecting dispose to delete the queue. It does not; the next `sync()` call sends what was left.
- Calling `sync()` again in the same teardown code after `disposeSync()`, which starts the manager once more.
