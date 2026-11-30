`beginLoad` tells March "a load has just started" and gives you back the function that says "it has finished". It is the
low-level half of March's load tracking: everything March loads itself (route chunks, `lazy()` parts, `march/net`
requests, `march/ai` calls) is announced this way, and you use `beginLoad` to announce loads March cannot see, such as a
WebSocket handshake, a file read or a `fetch` you wrote by hand. The announcement is what drives global busy
indicators (a top progress bar, a "loading…" badge) through `onLoad`.

## When to use

- A load whose start and end are in different places (an upload with progress callbacks, a worker that replies later):
  **beginLoad**.
- A load that is simply one promise: **trackLoad**, which calls `beginLoad` for you and settles it from the promise.
- Reading the number of running loads: **loadsActive**. Listening to starts and ends: **onLoad**.

## How it works

Calling `beginLoad` allocates an id, increments the running counter (unless the load is `background`) and emits a
`"start"` event to every `onLoad` listener. The returned function emits the matching `"end"` event with `ok`, the
`error` (when it failed) and `ms`, the elapsed time. It does its work only once: later calls are ignored, so calling it
from both a `then` and a `finally` is safe. The same events are also dispatched on `window` as `march:load`.

## Parameters

- `kind` — what is loading: `"route"`, `"part"`, `"net"`, `"fetch"`, `"ai"`, `"file"` or a string of your own. Default
  `"fetch"`.
- `key` — what it loads: a URL, a module key or a name. Default `""`.
- `background` — `true` for loads the user did not ask for (version polls, prefetches). They still emit events but are
  not counted in `active` / `loadsActive()`, so busy indicators can ignore them. Default `false`.

## Returns

A function `(ok?: boolean, error?: unknown) => void`. Call `end()` or `end(true)` on success and `end(false, error)` on
failure.

## Example

```ts
import { beginLoad } from "march/lazy";

function upload(file: File, send: (f: File, onDone: (err?: Error) => void) => void) {
  // announce the upload so the global progress bar reacts to it
  const end = beginLoad({ kind: "file", key: file.name });
  send(file, (err) => (err ? end(false, err) : end(true)));
}
```

## Common mistakes

- Forgetting to call the returned function on an error path: the counter stays above zero and a busy indicator never
  goes away. Put it in a `finally` or settle it from a promise (or use `trackLoad`).
- Marking user-visible work as `background`: it will not show in progress indicators.
