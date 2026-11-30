`configureWindow` sets how the window manager finds the app's other open tabs. The manager (`appWindow()`) tells you
whether this tab is visible and focused, how many tabs of the app are open, which one is the leader (the oldest, the
one that should run shared work such as a poller or the socket), and lets tabs send messages to each other through a
`BroadcastChannel`. The presence manager is built on it.

## When to use

- Two different apps on one origin must not see each other's tabs: give each its own `channel`.
- Heartbeats are too chatty (or too slow to notice a closed tab): change `heartbeat` and `ttl`.
- Reading `visible()` or `focused()` with the defaults needs no configuration.

## How it works

`configureWindow(config)` merges the options and disposes the live manager (the channel is closed, the other tabs are
told this one left); the next `appWindow()` call opens it again. Tabs announce themselves with a "hello", then send an
"I am here" ping every `heartbeat` ms. A tab that sends nothing for `ttl` ms is dropped from `tabs()`, which handles
a crash or a frozen tab. The leader is the oldest living tab; when it closes, the next oldest becomes leader and
`leader()` changes. If a tab is reconfigured it gets a new random `id`.

## Parameters

- `config.channel` — name of the `BroadcastChannel`; one per app. Default `"march:window"`.
- `config.heartbeat` — ms between "I am here" messages. Default `2000`.
- `config.ttl` — ms of silence after which a tab counts as gone. Default `6000` (3 heartbeats). Keep it larger than
  `heartbeat`.

## Returns

Nothing (`void`).

## Example

```ts
import { configureWindow, appWindow } from "march/managers";

configureWindow({ channel: "shop-app", heartbeat: 3000, ttl: 9000 });

const w = appWindow();
w.on("cart", (data) => cart.set(data as number)); // another tab changed the cart
w.broadcast("cart", 3);

// Only the leader tab polls the server
effect(() => { if (w.leader()) startPolling(); });
```

## Common mistakes

- A `ttl` shorter than `heartbeat`: tabs flicker in and out of `tabs()`.
- Running shared work in every tab: use `leader()`.
- Expecting `broadcast()` to reach the sending tab: it goes to the other tabs only.
