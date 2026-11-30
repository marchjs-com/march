`sessionManager` is the lifecycle handle of the session manager, the object behind `session()`. Use `session()` to start,
extend and end the session and to read the countdown; use this handle to check that it exists, read its options or tear
it down (for example when the user signs out and the app resets).

## When to use

- Starting, extending, ending, reading the countdown: `session()`.
- Setting options: `configureSession({ duration, warnBefore, onExpire, ... })`, which is
  `sessionManager.configure(...)`.
- Checking or stopping: `alive()`, `config()`, `dispose()`.

## Members

- `name`: `"session"`, the prefix of its events (`session:start`, `session:extend`, `session:warn`, `session:expire`,
  `session:end`).
- `get()`: the instance, created on first call (it also picks up a session another tab started). Reactive: bindings follow
  a re-created instance.
- `alive()`: whether an instance exists.
- `config()`:
  - `duration` session length in ms, default 30 minutes;
  - `warnBefore` ms before the end when `warning()` turns true, default 2 minutes;
  - `extendOnActivity` default `true`;
  - `extendEvery` at most one activity extension per this many ms, default 30 000;
  - `storageKey` localStorage key shared by tabs, default `"m.session"`, `null` for this tab only;
  - `onExpire` called once when the session runs out, default `null`.
- `configure(partial)`: merges options and disposes the live instance. The running countdown stops with it; because the
  deadline is stored under `storageKey`, a new instance picks up a still-valid deadline when it is created.
- `dispose()`: stops the tick, the activity listener and the storage listener. It does not clear the stored deadline or
  call `onExpire`; call `session().end()` first when the user signs out.

## Example

```ts
import { sessionManager, configureSession, session } from "march/managers";

configureSession({ duration: 15 * 60_000, extendOnActivity: false });
console.log(sessionManager.config().duration); // 900000

session().start();
// ... on explicit sign-out:
session().end();            // other tabs end too
sessionManager.dispose();   // stop timers in this tab
```

## Common mistakes

- Calling `dispose()` instead of `end()` on sign-out: other tabs keep a valid deadline.
- Configuring after `start()` and expecting the running countdown to use the new `duration`: it keeps the stored deadline
  until the next `start()` or `extend()`.
