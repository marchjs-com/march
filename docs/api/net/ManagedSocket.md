`ManagedSocket` is a WebSocket that looks after itself. A raw `WebSocket` dies when the Wi-Fi blinks and leaves you to
reconnect, re-subscribe and resend by hand. `ManagedSocket` reconnects with growing, jittered waits, renews your topic
subscriptions after every reconnect, keeps the line alive with a heartbeat, holds outgoing messages while disconnected,
matches replies to requests by id, and exposes its state as signals so the UI can show "reconnecting…". It can also share
one connection among all tabs of the app.

You usually get one through `socket(url, options?)`, which returns the same managed socket for the same URL, or through
`Api.stream()` / `WsTransport`. Use `new ManagedSocket(url, options)` only when you want a private, unregistered instance.

## When to use

- Live data: notifications, chat, presence, dashboards pushed by the server. For one-way server updates, `sse:` streams are
  simpler. For ordinary request/response, use `net`.
- When you need the reconnect and re-subscribe logic that a bare `WebSocket` does not give you.

## How it works

`new ManagedSocket<In, Out>(url, options)` connects immediately (unless `lazy`). `url` may be `ws:/path`, a relative path
(resolved against the page; `https` pages get `wss:`) or a full `ws(s)://` URL. The messages are encoded with a protocol
(`jsonProtocol` by default).

State (all signals, read with `()`):

- `state()`: `"idle" | "connecting" | "open" | "reconnecting" | "closed"`.
- `attempts()`: reconnect tries since the last successful open. `queued()`: messages waiting for a connection.
- `leader()`: whether this tab owns the connection (always true unless `shared`).

Methods:

- `send(msg)`: sends now, or queues while not connected (the oldest are dropped past `queue`, default 100; `queue: 0`
  throws an `offline` `AppError` instead).
- `request(msg, { timeout?, signal? })`: sends with an `id` and resolves with the server's reply data (rejects with the
  reply's `error`, a `timeout` after `requestTimeout` ms, default 15000, or an abort).
- `subscribe(topic, fn)`: calls `fn` for server messages with that topic and returns an unsubscribe function. The topic is
  re-subscribed after every reconnect; the last unsubscribe sends `unsub`.
- `on(type, fn)`: listens by message `type`, or `"*"` for every message. Returns an unsubscribe function.
- `connect()`, `drop()` (cut the line and let it reconnect, for tests), `close()` (final: no reconnect, pending requests
  reject).

Options: `protocols`, `protocol` (override parts of the message format), `reconnect: { min, max, factor, jitter } | false`
(defaults 500 ms, 30 s, 2, 0.3; `false` never reconnects), `heartbeat: { interval, timeout } | false` (a `ping` every 25 s,
reconnects when nothing was heard for twice that), `requestTimeout`, `queue`, `shared` (one connection for all tabs using Web
Locks and BroadcastChannel; falls back to one per tab), `lazy`, `factory` (custom socket creator for tests).

An unexpected close is reported to `march/errors` as a `warning` `AppError`; a normal close code 1000 is not.

## Example

```tsx
import { onCleanup } from "march";
import { socket } from "march/net";

interface ServerMsg { topic?: string; type?: string; data?: unknown }
interface ClientMsg { type: string; [k: string]: unknown }

const live = socket<ServerMsg, ClientMsg>("ws:/live", { heartbeat: { interval: 20_000 }, shared: true });

export function LiveBadge() {
  let $unread = 0;
  const off = live.subscribe("notifications", () => { $unread += 1; });   // renewed after reconnects
  onCleanup(off);
  return (
    <span>
      <If when={live.state() !== "open"}>offline ({live.attempts()} tries) </If>
      Unread: {$unread}
    </span>
  );
}

// Ask the server something and wait for the matching reply
export const whoAmI = () => live.request<{ name: string }>({ type: "whoami" });
```

## Common mistakes

- Expecting `request()` to work when the server does not echo `re: <id>`: it times out.
- Calling `socket(url, options)` a second time with different options: the registered socket for that URL is reused and the
  new options are ignored (unless it was closed).
- Forgetting `off()` for a subscription made outside a component.
- Using `queue` unlimited: messages are capped; the oldest are dropped silently.
