`idleManager` is the manager object behind `idle()`. It owns the single idle-tracking instance and its configuration. App
code uses `idle()`, `configureIdle()` and `disposeIdle()`; `idleManager` is for code that needs the manager itself: asking
whether the input listeners exist, reading the config, or passing it to generic tooling.

## When to use

- To read idleness, subscribe or reset: `idle()`.
- To change the timeout or the events that count: `configureIdle({ timeout: 120_000 })`.
- To ask about the manager without starting it: `idleManager.alive()` (calling `idle()` would add the listeners) and
  `idleManager.config()`.

## How it works

It is a `Manager<Idle, IdleConfig>` produced by `defineManager("idle", ...)`:

- `name` — `"idle"`; events are `idle:idle` and `idle:active` (with `{ after }` in ms), plus `idle:start` / `idle:dispose`.
- `get()` — the instance, created on the first call. `idle()` is this.
- `alive()` — `true` while an instance exists.
- `configure(partial)` — merges options (`timeout`, `events`, `throttle`, `hiddenIsIdle`) and disposes a live instance;
  the next `get()` builds a new one. Callbacks registered with `onIdle` / `onActive` / `onActivity` on the old instance
  are dropped; subscribe again after configuring.
- `config()` — current options. `dispose()` — remove the listeners and callbacks.

The session manager reads the idle instance through an effect, so a re-configured idle manager is followed
automatically.

## Example

```ts
import { idleManager, configureIdle, idle, onManager } from "march/managers";

configureIdle({ timeout: 2 * 60_000, hiddenIsIdle: true });

idleManager.alive();          // false: no listeners yet
idle().onIdle(() => console.log("away"));
idleManager.alive();          // true

// the same information as an event
onManager("idle:idle", (m) => console.log("idle after", (m.detail as { after: number }).after, "ms"));
```

## Common mistakes

- Calling `configureIdle` after you subscribed with `onIdle`: the subscriptions are lost with the old instance.
- Using `idleManager.get()` just to check; that starts the listeners. Use `alive()`.
