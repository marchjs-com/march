`mockSocketServer()` creates fake WebSocket servers that live in memory, so code that uses `socket()` can run without a
real server. You declare what happens when a client connects and when it sends a message, and push messages to the
connected clients from your own code (a button in a demo, a test step). It works without `net.mock()`; `net.mock()` uses
one internally for its `ws()` handlers.

## When to use

- Test or demo a live feature (chat, notifications, a price ticker, presence) with no backend.
- Test reconnect behaviour: `drop(path)` closes every connection and the managed socket reconnects.
- If you already use `net.mock(...)`, call its `ws()` / `publish()` instead (same methods).

## How it works

You get an object; nothing is global until you use `factory`:

- `factory` — a function `(url) => SocketLike` for a `ManagedSocket`: `socket("ws:/live", { factory: server.factory })`
  (or `setSocketFactory(server.factory)` for all sockets). It matches the **path** of the address; with no server
  registered for the path it throws, which the socket reports as a warning and retries.
- `ws(path, onConnect?, onMessage?)` — define a server at `path`. `onConnect(client)` runs after each connection opens;
  `onMessage(msg, client)` runs for each message the client sends, and if the message has an `id` and you return a
  value (or a promise), it is sent back as the reply `{ re: id, data }` (a rejection becomes `{ re: id, error }`). A
  `client` has `path`, `topics` (a `Set` of what it subscribed to), `send(msg)`, `close(code?)` and `onMessage(fn)`.
- `publish(path, topic, data)` — sends `{ topic, data }` to the clients subscribed to `topic`. `publish(path, message)`
  with one value sends that message to every client. Returns how many clients received it.
- `drop(path)` — closes every connection on the path (code 4001); they reconnect.
- `clients(path)` — how many are connected.

Built in: `ping` is answered with `pong`, and `sub` / `unsub` messages update `client.topics`. Connecting takes `delay()`
ms (default 20).

## Parameters

- `delay` — optional function returning the connection delay in ms. Default 20.

## Returns

A `MockSocketServer`: `factory`, `ws`, `publish`, `drop`, `clients`.

## Example

```ts
import { socket } from "march/net";
import { mockSocketServer } from "march/net/mock";

const server = mockSocketServer();
server.ws("/live",
  (client) => client.send({ type: "hello" }),                       // on connect
  (msg) => (msg.type === "echo" ? { text: msg.text } : undefined),  // reply for requests with an id
);

const sock = socket<{ type: string }>("ws:/live", { factory: server.factory });
sock.subscribe("prices", (m) => console.log(m));
server.publish("/live", "prices", { sym: "ACME", price: 12.3 });    // after the socket opens
```

## Common mistakes

- Publishing before the client connected and subscribed: nobody receives it (the count returned is 0).
- Defining the path with the `ws:` prefix: `ws("/live")`, not `ws("ws:/live")`.
- Forgetting `factory` when using a standalone server: `socket()` then tries the real network.
