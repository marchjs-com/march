The sync manager is an outbox for the user's changes. When the user saves a note, likes a post or submits a form while
offline (or the server fails), the write goes into a queue that is kept in `localStorage`, and the manager sends it as
soon as it can: in order, with growing waits between retries, and with an `Idempotency-Key` header so the server can
ignore a write it already applied. `sync()` returns the manager, creating it on first call; creating it also sends
whatever an earlier visit left in the queue.

## When to use

- Writes that must not be lost: drafts, comments, orders, settings, "mark as read".
- Apps that should work offline and catch up later.
- For reads, use `net` (it has its own offline wait and cache). For an immediate request whose failure the user should see
  at once, call `net` directly. For data that never leaves the device, use `storage()`.

## How it works

`enqueue({ url, method, body, headers, category })` adds an item (method defaults to `POST`) to the queue and tries to
flush straight away. Items go out one at a time, oldest first: an item waiting for its retry holds back the ones behind it,
so a later edit can never overtake an earlier one. Each send goes through `net` with the item id as `Idempotency-Key`,
no `net`-level retry (the manager owns retries) and the configured `timeout`.

When a send fails:

- A 4xx answer (except 408 and 429) means the server refused this write; retrying would not help. The item is marked
  `failed`, kept in the queue, and the next one may go.
- Anything else (network error, 5xx, 408, 429) is retried after `delay * factor^(tries-1)` ms, at most `max` ms, up to
  `count` tries in total; after that the item is marked `failed` too.

Everything is reactive: `queue()`, `pending()` (items still to send), `failed()`, `online()`, `status()` and `lastSync()`
are signals-style accessors you can read in JSX. `status()` is `"syncing"` while sending, `"offline"` when there is work
but no connection, `"waiting"` when there is work and a connection (waiting for a retry), `"error"` when only failed items
are left, otherwise `"idle"`. Coming back online flushes the queue by itself.

Events on the `managers` channel: `sync:queued`, `sync:sent`, `sync:retry`, `sync:failed`, `sync:synced` (queue
emptied) and `sync:status`.

## Parameters and returns

`enqueue(request)` returns the queued `SyncItem` (`id`, `url`, `method`, `body`, `tries`, `next`, `error`, `failed`).
Other methods: `flush()` (send everything due now), `retry(id?)` (retry one failed or waiting item, or all), `remove(id)`,
`clear()`, `dispose()`.

Configure with `configureSync({ net, storageKey, retry: { delay, factor, max, count }, timeout })`. Defaults: the app's
`net`, `storageKey: "m.sync"` (`null` keeps the queue in memory only), delay 1000 ms, factor 2, max 60000 ms, 8 tries,
timeout 15000 ms.

## Example

```tsx
import { sync } from "march/managers";
import { Button } from "march/ui";

function NoteEditor(props: { note: { id: string; text: string } }) {
  const outbox = sync();
  const save = (): void => {
    // Queued and sent now, or as soon as the connection is back
    outbox.enqueue({ url: `/api/notes/${props.note.id}`, method: "PUT", body: props.note });
  };
  return (
    <div>
      <Button on:click={save}>Save</Button>
      <p>
        {() => (outbox.pending() ? `${outbox.pending()} change(s) waiting (${outbox.status()})` : "All saved")}
      </p>
      {() => outbox.failed() > 0 && <Button on:click={() => outbox.retry()}>Retry failed saves</Button>}
    </div>
  );
}
```

## Common mistakes

- Queueing a write the server cannot make idempotent: the `Idempotency-Key` helps only if your API honors it.
- Using it for reads: the queue is for writes; reads are answered by `net`.
- Ignoring `failed()`: failed items stay in the queue until you `retry()` or `remove()` them.
- Expecting the queue to survive with `storageKey: null`: it lives in memory and is lost on reload.
