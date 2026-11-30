`socket(url, options?)` gives you a managed WebSocket for an address: a connection that reconnects by itself, keeps
your topic subscriptions alive across reconnects, answers `request()` calls with the matching reply, and exposes its
state as signals you can show in the UI. Use it for live data (chat, notifications, prices) instead of `new WebSocket`.

## When to use

- Live updates pushed by the server: `subscribe(topic, fn)` or `on(type, fn)`.
- Request / reply over the socket: `request(msg)` resolves with the reply that carries the same id.
- One-off calls that fit HTTP better (load a list, save a form): use `net.get` / `net.post`; the same `net` can also
  talk over a socket with `url: "ws:/…"` (see **WsTransport**).

## How it works

`socket` keeps one `ManagedSocket` per url (the url string you pass, as is) and returns the same one to every caller. A
socket that was closed is replaced by a new one on the next call. The `options` are used only when the socket is
created; later calls with other options get the existing socket. Relative addresses (`"ws:/live"`, `"/live"`) are
resolved against the page, `https:` pages use `wss:`.

What the socket does for you:

- **Reconnect**: on loss it waits `min * factor^n` ms (defaults 500, ×2, at most 30 s, ±30 % jitter) and retries;
  `reconnect: false` disables it. Unexpected closes are reported to `march/errors` as warnings.
- **Heartbeat**: sends `{ type: "ping" }` every 25 s; if nothing arrives for twice that, it closes and reconnects.
- **Topics**: `subscribe` sends `{ type: "sub", topic }` and sends it again after each reconnect; messages with
  `{ topic, data }` go to that topic's handlers. `on(type, fn)` listens by `type`, `on("*", fn)` to everything.
- **Requests**: `request(msg)` adds an `id`; the server answers `{ re: id, data }` or `{ re: id, error }`. Times out
  after `requestTimeout` (15 s).
- **Queue**: messages sent while disconnected wait (up to `queue`, 100) and are sent on open; `queue: 0` throws instead.
- **Signals**: `state()` (`idle`, `connecting`, `open`, `reconnecting`, `closed`), `attempts()`, `queued()`, `leader()`.

## Parameters

- `url` — the address; `ws:` / `wss:` prefix optional.
- `options.protocols` — WebSocket sub-protocols.
- `options.protocol` — replace parts of the message protocol (encode, decode, subscribe message…); default is JSON.
- `options.reconnect`, `heartbeat`, `requestTimeout`, `queue` — as above; `false` turns reconnect or heartbeat off.
- `options.lazy` — connect on the first `send` / `subscribe` instead of at once.
- `options.shared` — one connection for all tabs of the site (Web Locks pick a leader, BroadcastChannel relays).
- `options.factory` — create the socket yourself (tests, mock).

## Returns

A `ManagedSocket<In, Out>`: `In` is the type of messages from the server, `Out` the type you send.

## Example

```tsx
import { onCleanup, For } from "march";
import { socket } from "march/net";

type Chat = { topic: "room"; data: { from: string; text: string } };

function Room() {
  let $lines: string[] = [];
  const sock = socket<Chat, { type: "say"; text: string }>("ws:/chat", { heartbeat: { interval: 20_000 } });
  // subscription is renewed after reconnects; the function returned stops it
  const off = sock.subscribe("room", (m) => { $lines = [...$lines, `${m.data.from}: ${m.data.text}`]; });
  onCleanup(off);
  return <div>
    <p>{() => (sock.state() === "open" ? "Online" : "Reconnecting…")}</p>
    <For each={$lines}>{(l) => <p>{l}</p>}</For>
    <button on:click={() => sock.send({ type: "say", text: "Hi" })}>Say hi</button>
  </div>;
}
```

## Common mistakes

- Passing different options for a url that already has a socket: the first call's options win.
- Calling `close()` on a socket other components still use: it is shared per url; closing ends it for everyone.
- Forgetting the unsubscribe function: handlers stay registered after the component is gone.
- Sending before connecting with `queue: 0`: it throws an `offline` `AppError`.
