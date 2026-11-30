`windowManager` is the handle on the window manager itself: the lazily created singleton behind `appWindow()`,
`configureWindow()` and `disposeWindow()`. The window manager tracks this tab's visibility and focus and the other open
tabs of the same app; `windowManager` controls its lifecycle and options.

## When to use

- Changing how tabs find each other: the BroadcastChannel name, the heartbeat, the time after which a silent tab counts as
  gone.
- Checking `alive()` without starting the manager (starting it opens a BroadcastChannel and a timer).
- To read `visible()`, `leader()`, `count()` or to `broadcast()` between tabs, use `appWindow()`.

## How it works

The manager holds a config (defaults: `channel: "march:window"`, `heartbeat: 2000` ms, `ttl: 6000` ms) and at most one live
`AppWindow`. `get()` creates it in its own reactive root: it announces the tab with a `hello`, then sends a `ping` every
`heartbeat` ms and drops tabs not heard from for `ttl` ms (a closing tab says `bye` on `pagehide`). The oldest tab is the
leader. `configure(partial)` merges options and disposes the live instance, which sends `bye`, closes the channel and
removes the listeners; the next `get()` joins again with a new tab id, so other tabs briefly see a closed and a new tab.
Start and dispose are reported as `window:start` and `window:dispose`.

## Returns

`{ name: "window", get(), alive(), configure(partial), config(), dispose() }`.

## Example

```ts
import { windowManager, appWindow } from "march/managers";

// Isolate two apps served from the same origin, and notice a closed tab sooner
windowManager.configure({ channel: "billing-app:window", heartbeat: 1000, ttl: 3000 });

console.log(windowManager.alive());   // false until appWindow() is called
appWindow().on("logout", () => location.reload());
console.log(windowManager.config().heartbeat); // 1000
```

## Common mistakes

- Two different apps on one origin using the default channel: their tabs count each other. Give each a channel name.
- Setting `ttl` below `heartbeat`: live tabs are dropped between pings and the count flickers. Keep `ttl` at about three
  heartbeats or more.
- Configuring while the app runs: every other tab sees this tab leave and come back.
