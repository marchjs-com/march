`presenceManager` is the lifecycle handle of the presence manager, the object behind `presence()`. Use `presence()` to
read the user's state and the peers; use this handle to inspect the options, check whether it is running, or shut it
down. Starting presence also starts the idle and window managers, so disposing it is how you stop that work in a test.

## When to use

- Reading state: `presence()`.
- Setting options: `configurePresence({ report, heartbeat, shareTabs })`, which is `presenceManager.configure(...)`.
- Checking or stopping: `alive()`, `config()`, `dispose()`.

## Members

- `name`: `"presence"`, the prefix of its events (`presence:change`, `presence:peer`).
- `get()`: the instance, created on first call (listeners for online/offline are added then). Reactive: bindings follow a
  re-configured instance.
- `alive()`: whether an instance exists.
- `config()`: `report` (a function that receives the state and `{ tab, since }`, default `null`), `heartbeat`
  (ms between repeated reports, default 30 000, `0` = only when it changes), `shareTabs` (default `true`).
- `configure(partial)`: merges options, disposes the live instance (peers and tab states are lost) and lets the next
  `get()` build a new one.
- `dispose()`: stops the effects, the tab messages, the heartbeat timer and the online/offline listeners.

## Example

```ts
import { presenceManager, configurePresence, presence } from "march/managers";

configurePresence({ report: (state, info) => api.post("/presence", { state, ...info }), heartbeat: 0 });

presence();                              // starts presence (and idle, window)
console.log(presenceManager.alive());    // true
console.log(presenceManager.config().heartbeat); // 0

presenceManager.dispose();               // e.g. on sign-out
```

## Common mistakes

- Reconfiguring while peers are tracked: they are dropped; set options once at startup.
- Expecting `dispose()` to also stop the idle manager: it only releases what presence started; `idle()` keeps its own
  lifecycle.
