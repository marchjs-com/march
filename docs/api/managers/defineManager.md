`defineManager` is the factory every March manager is built with. A manager is an app-wide service that exists once:
the viewport, the consent record, the hotkeys, the notification inbox. `defineManager(name, create, defaults)` wraps
your `create` function so that the service is made lazily (on the first `get()`), configured globally, observable
through events, and shut down cleanly. You use it to write your own manager; to use a built-in one you call its
accessor (`viewport()`, `hotkeys`, `dispose…()`), which is a thin wrapper around the object this function returns.

## When to use

- A service that must exist once per app and holds listeners, timers or state: a websocket hub, a connection monitor,
  a clock: **defineManager**.
- State that belongs to one component or one screen: a plain signal inside the component. Managers are for things
  nobody should create twice.
- A value that only needs a default and a setter: a module-level `signal`. A manager is worth it when the service has
  something to start and something to stop.

## How it works

`defineManager` returns a `Manager<T, C>` handle. Nothing runs until somebody calls `get()`.

- `get()` runs `create(config)` once, inside its **own reactive root** (untracked, with no owner), and keeps the
  result. The instance therefore outlives the component that happened to ask first, and nothing it creates is tracked
  by that component. It emits `<name>:start` on the `managers` channel.
- `get()` also reads an internal version signal. When `get()` is called inside a binding or effect, that binding
  follows the manager: after `configure()` or `dispose()` it re-runs and receives the new instance.
- `configure(partial)` merges into the config (a shallow merge over the defaults) and **disposes a live instance**. The
  next `get()` builds a new one with the new config. Configure at startup, before anything uses the manager; whatever
  state the old instance held is gone.
- `dispose()` calls the instance's own `dispose()` (if it has one), forgets the instance, emits `<name>:dispose` and
  bumps the version. It does nothing when no instance is alive. The manager does not close the reactive root for you:
  your `dispose()` must stop every timer, listener and effect that `create` started.
- `alive()` tells whether an instance exists; `config()` returns the current merged config; `name` is the name you gave.

Events go through channels, not callbacks: `emit(name, type, detail)` publishes on the `managers` channel (topic
`<name>:<type>`, the last 50 are replayed to late listeners) and on `managers.<name>`. Listen with
`onManager("name:*", fn)`.

## Parameters

- `name` — a unique string ("viewport", "clock"). It prefixes every event topic and signal name in devtools.
- `create` — `(config: C) => T`. Builds the instance. `T` may be anything; if it has a `dispose()` method, the manager
  calls it. `create` receives the merged config as a value: it sees the config as it was at creation time.
- `defaults` — `C`, the starting config. `configure` merges over a copy of it; the object you pass is not mutated.

## Returns

A `Manager<T, C>` with `name`, `get()`, `alive()`, `configure(config)`, `config()` and `dispose()`.

## Example

```ts
import { signal } from "march";
import { defineManager, onManager } from "march/managers";

interface ClockConfig { interval: number }

function createClock(cfg: ClockConfig) {
  const now = signal(Date.now());
  const id = setInterval(() => now.set(Date.now()), cfg.interval);
  // dispose must undo everything create started
  return { now, dispose: () => clearInterval(id) };
}

export const clockManager = defineManager("clock", createClock, { interval: 1000 });
export const clock = () => clockManager.get();
export const configureClock = (c: Partial<ClockConfig>) => clockManager.configure(c);

// in a component: re-renders every second, and follows configureClock() automatically
// <p>{new Date(clock().now()).toLocaleTimeString()}</p>

// somewhere else: watch the lifecycle
onManager("clock:*", (m) => console.log(m.topic)); // "clock:start", "clock:dispose"
```

## Common mistakes

- Starting a timer or listener in `create` and leaving it out of `dispose()`: after `configure()` the old instance
  keeps running next to the new one.
- Calling `configure()` in the middle of the app's life and expecting state to survive: the instance is disposed and
  rebuilt.
- Creating a manager inside a component: it is app-wide. Define it once at module level.
- Reading the instance once and caching it (`const c = clock()` at module level): after a re-configure you hold the
  disposed one. Call the accessor where you use it.
