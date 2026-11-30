`closeSockets()` closes every managed socket that `socket(url)` created and forgets them. Call it when the live connections
must end: the user signs out, the app switches account, or a test finishes and must not leave open connections behind.

## When to use

- Sign-out: live connections carried the old user's identity or subscriptions, so drop them (then call `net.abortAll()` for
  pending HTTP requests too).
- Test teardown (`afterEach(closeSockets)`) so one test's sockets do not leak into the next.
- Not needed on normal page navigation: sockets live in the module for the whole session and are shared; closing one makes
  the next `socket(url)` create a new connection.

## What it does

For every socket in the registry it calls `close()`: pending requests reject with an abort error, reconnect timers and
heartbeats stop, the state becomes `"closed"`, and for shared sockets the Web Lock and BroadcastChannel are released.
Then it empties the registry, so `socket(url)` afterwards builds a fresh `ManagedSocket`. It takes no arguments and returns
nothing. Sockets you created with `new ManagedSocket(...)` yourself are not in the registry; close those with their own
`close()`.

## Example

```ts
import { socket, closeSockets, net } from "march/net";

const live = socket<{ topic: string; data: unknown }>("ws:/live");
live.subscribe("notifications", (m) => showToast(m.data));

export async function signOut() {
  net.abortAll();        // cancel in-flight HTTP requests
  closeSockets();        // drop every live connection and subscription
  await session.clear();
  location.assign("/login");
}

// vitest
afterEach(() => closeSockets());
```

## Common mistakes

- Holding on to the old `ManagedSocket` object after `closeSockets()`: it is closed for good; call `socket(url)` again.
- Expecting it to close `SseTransport` streams: only WebSocket sockets in the registry are closed. Stop a stream with the
  function `subscribe` returned, or the owner's cleanup.
