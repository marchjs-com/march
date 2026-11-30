`setSocketFactory(factory)` replaces how March creates WebSocket connections. By default a managed socket calls
`new WebSocket(url, protocols)`; with a factory installed it calls your function instead, and your function returns any
object shaped like a socket (`SocketLike`). It is the hook that lets tests and the mock provider fake a server.

## When to use

- Tests: return a fake socket and drive it by hand.
- Development without a backend: `net.mock(...)` installs a factory that serves your `ws(...)` handlers for you.
- For one socket only, pass `factory` in that socket's options (`socket(url, { factory })`) instead, so other sockets
  are not affected.

## How it works

The factory is a module-wide default that every `ManagedSocket` reads each time it connects (including each
reconnect). Changing it affects the next connection, not ones already open. A per-socket `factory` option wins over it.
`null` brings back the real `WebSocket`. The factory receives the full address (`wss://…`) and the optional protocols
and must return an object with `readyState`, `send`, `close` and the callbacks `onopen`, `onclose`, `onmessage` and
`onerror`, which the managed socket assigns. If the factory throws, the error is reported as a warning and a reconnect
is scheduled.

## Parameters

- `f` — `(url, protocols?) => SocketLike`, or `null` for the real WebSocket.

## Returns

Nothing (`void`).

## Example

```ts
import { setSocketFactory, socket, closeSockets, type SocketLike } from "march/net";

// a fake that opens at once and echoes every message back
const echo = (): SocketLike => {
  const s: SocketLike = {
    readyState: 0,
    send: (data) => { setTimeout(() => s.onmessage?.({ data }), 0); },
    close: () => { s.readyState = 3; s.onclose?.({ code: 1000 }); },
    onopen: null, onclose: null, onmessage: null, onerror: null,
  };
  setTimeout(() => { s.readyState = 1; s.onopen?.(); }, 0);
  return s;
};

setSocketFactory(echo);
const sock = socket("ws:/echo");     // uses the fake
// … run the test …
closeSockets();
setSocketFactory(null);              // back to the real WebSocket
```

## Common mistakes

- Forgetting `setSocketFactory(null)` after a test: later tests keep talking to the fake. `net.mock(false)` resets it too.
- Expecting open sockets to switch: only the next connect uses the new factory.
- Calling `net.mock()` and then `setSocketFactory()` yourself: the later call wins and the mock sockets stop working.
