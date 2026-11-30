`configurePresence` sets how the presence manager reports "is this user here?" to your server and to the other tabs.
The manager (`presence()`) combines three sources into one state: the idle manager, the window manager (is the tab
visible) and the network. The state is `"active"` (working in the app), `"idle"` (no input for a while), `"away"` (tab
hidden) or `"offline"`. With several tabs open, `overall()` is the most present state among them.

## When to use

- You show who is online (a chat, a shared document): send the state to your socket with `report`.
- You keep the default `heartbeat` of 30 seconds, change it, or turn the repeating report off.
- You do not want tabs to tell each other their state: `shareTabs: false`.
- Reading the state (`presence().state()`) needs no configuration.

## How it works

`configurePresence(config)` merges the options and disposes the live manager (timers and listeners removed, peers
forgotten); the next `presence()` call starts a new one, which also starts the idle and window managers. The state is
computed in this order: not online gives `"offline"`, otherwise a hidden tab gives `"away"`, otherwise idle gives
`"idle"`, otherwise `"active"`. `report(state, { tab, since })` is called with `overall()` once at start, whenever it
changes, and every `heartbeat` ms while a `report` exists. Exceptions thrown inside `report` are logged, not rethrown.
Other people's states, which you receive from the server, are stored with `setPeer(id, state, meta)`.

## Parameters

- `config.report` — `(state, info: { tab: string; since: number }) => void` or `null` (default: nothing is sent).
- `config.heartbeat` — ms between repeated reports while nothing changes; `0` reports only on change. Default
  `30000`. It runs only when `report` is set.
- `config.shareTabs` — `true` (default): this tab's state is broadcast to the other tabs through the window manager,
  which is how `overall()` and `tabs()` know about them.

## Returns

Nothing (`void`).

## Example

```ts
import { configurePresence, presence } from "march/managers";

configurePresence({
  report: (state) => socket.send({ type: "presence", state }),
  heartbeat: 20_000,
});

socket.on("presence", (p) => presence().setPeer(p.userId, p.state, { name: p.name }));
const online = () => presence().peers().filter((p) => p.state === "active");
```

## Common mistakes

- Setting `report` and expecting reports from a closed tab: the server should treat a missing heartbeat as offline.
- Using `state()` where you mean `overall()`: `state()` is only this tab.
