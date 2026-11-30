`jsonProtocol` is the default message format of `ManagedSocket`: it describes how messages are encoded to text, how the
server's messages are recognized (topic message, reply, typed notice, pong) and what subscribe, unsubscribe and heartbeat
messages look like. Your server must speak it, or you override the parts that differ with the `protocol` option.

## The wire format

Client to server (JSON text):

- `{ "type": "sub", "topic": "users" }` and `{ "type": "unsub", "topic": "users" }` on subscribe and unsubscribe.
- `{ "type": "ping" }` as heartbeat.
- Any message you `send()` as is; a message you `request()` gets an `id` field added.

Server to client:

- `{ "topic": "users", "data": … }` goes to `subscribe("users", fn)` handlers (the whole message is passed to `fn`).
- `{ "re": "<id>", "data": … }` answers the request with that id; `{ "re": "<id>", "error": … }` rejects it with an
  `AppError`.
- `{ "type": "notice", … }` goes to `on("notice", fn)` handlers; every message also reaches `on("*", fn)`.
- `{ "type": "pong" }` is swallowed (it keeps the connection alive).
- Frames that are not JSON stay as strings.

## Members

`jsonProtocol` is an object implementing `SocketProtocol`: `encode`, `decode`, `sub`, `unsub`, `ping`, `isPong`, `topicOf`,
`withId`, `replyTo`, `typeOf`. To adapt to another server, pass only the functions that differ; they are merged over this
one: `socket(url, { protocol: { sub: (t) => ({ action: "join", room: t }) } })`.

## Example

```ts
import { socket, jsonProtocol, type SocketProtocol } from "march/net";

// A server that wants { action: "join", room } and uses `kind` instead of `type`
const chat = socket("ws:/chat", {
  protocol: {
    sub: (room) => ({ action: "join", room }),
    unsub: (room) => ({ action: "leave", room }),
    typeOf: (m) => (m as { kind?: string }).kind,
  } satisfies Partial<SocketProtocol>,
});

chat.subscribe("lobby", (m) => console.log(m));
console.log(jsonProtocol.encode({ type: "ping" }));   // '{"type":"ping"}'
```

## Common mistakes

- Sending a request whose server never echoes `re: id`: `request()` waits until its timeout (15 s by default).
- Replacing `topicOf` but not `sub`: you subscribe in one format and the server answers in another.
- Expecting a non-object message to have a topic or type: they are `undefined`, only `on("*")` sees them.
