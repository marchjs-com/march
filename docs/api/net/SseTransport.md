`SseTransport` lets `net` talk over server-sent events (SSE): a plain HTTP connection the server keeps open and writes
messages into, one way, server to browser. It is registered on the default `net` under the name `sse`, so addresses
that start with `sse:` use it.

## When to use

- The server pushes updates and the client never replies over the same channel (progress of a job, a live feed,
  notifications): SSE is simpler than a WebSocket and the browser reconnects by itself.
- Two-way conversation (messages both ways, request / reply): use **WsTransport** / `socket()`.
- Ordinary request / response: the default `http` transport.

## How it works

It implements the transport interface with two methods.

- `stream(url, onMessage, { signal, onError })` opens an `EventSource` at the resolved address (see `resolveUrl`), parses
  each message's data as JSON (text that is not JSON stays text) and calls `onMessage`. It returns a stop function that
  closes the stream; an aborted `signal` stops it too. `EventSource` reconnects on its own after a drop, while the
  stream is still wanted. On an error it calls `onError` with an `AppError` of type `network`. With the `event` option
  only events of that name are delivered; otherwise the default `message` events.
- `send(ctx)` (what `net.get("sse:/path")` uses) opens the stream, resolves with the **first** message as the response
  (`status: 200`) and closes. Use it for a single server push; an error rejects.

If `EventSource` does not exist (some servers or tests) `stream()` throws a `runtime` `AppError`; pass your own
`EventSource` class in the constructor options for tests.

## Parameters

Constructor option object, all optional:

- `withCredentials` — send cookies on cross-origin streams (default `false`).
- `event` — deliver only events with this name.
- `EventSource` — a replacement constructor (tests).

## Returns

An `SseTransport` instance with `name` `"sse"`.

## Example

```ts
import { net, SseTransport } from "march/net";

// already registered on `net`; add a second one that reads a named event
net.transport(new SseTransport({ event: "progress", withCredentials: true }), "sse-progress");

// stream through the net's transport table
const stop = net.transports.get("sse")!.stream!("sse:/jobs/42/events", (msg) => {
  console.log("update", msg);
}, { onError: (e) => console.warn(e.message) });

// later
stop();
```

## Common mistakes

- Expecting to send data to the server: SSE is one way. Send with a normal request and listen with the stream.
- Forgetting the stop function: the connection stays open until you call it or abort the signal.
- Waiting for many messages from `net.get("sse:…")`: it resolves with the first one only; use `stream()`.
