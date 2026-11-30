`WsTransport` lets `net` send requests over a WebSocket and listen to its topics, using the same `net.request` API as
HTTP. It is registered on the default `net` as `ws`, so any address that starts with `ws:` goes through it. Under the
hood it uses the managed sockets from `socket()`, so reconnect, heartbeat and queueing come with it.

## When to use

- You already have a WebSocket server and want its calls to share the net features: `category`, `timeout`, events,
  middleware, the inspector.
- A live feed in a `march/net` `Api` class endpoint (`stream`): `ws:/path#topic` subscribes to a topic.
- You need full control of the socket (state signals, `on("*")`, request options): use `socket()` directly.

## How it works

One `ManagedSocket` per address is shared through `socket()`; the part of the url after `#` is the topic and is not
part of the address.

- `send(ctx)`: sends `ctx.req.body` as the message, or, when there is no body,
  `{ type: <method in lower case>, ...query }`, and waits for the reply with the matching id. The reply's `data` is the
  response (`status: 200`). The request's `timeout` is the reply timeout; `ctx.signal` aborts the wait.
- `stream(url, onMessage, { signal })`: with `ws:/path#topic` it subscribes to that topic (resubscribed after every
  reconnect); without a topic it receives every message. It returns a function that unsubscribes; an aborted `signal`
  unsubscribes too.

## Parameters

Constructor: `new WsTransport(options?)` takes the same `SocketOptions` as `socket()` (`reconnect`, `heartbeat`,
`queue`, `protocol`, `shared`, `lazy`, `factory`…). They apply to every socket this transport creates.

## Returns

A `WsTransport` instance with `name` `"ws"`.

## Example

```ts
import { net } from "march/net";

// request / reply over the socket: the server answers { re: id, data }
const user = await net.request<{ id: string; name: string }>({
  url: "ws:/rpc",
  body: { type: "getUser", id: "42" },
  timeout: 5000,
});

// live updates for a topic
const stop = net.transports.get("ws")!.stream!("ws:/live#prices", (msg) => console.log(msg));
stop();   // unsubscribe
```

## Common mistakes

- Expecting a reply from a server that does not echo the request id: `request` waits until the timeout fails.
- Putting the topic in the query: only the `#topic` fragment selects a topic.
- Registering `new WsTransport({ ... })` after sockets for the same address exist: the first socket created keeps
  its options.
