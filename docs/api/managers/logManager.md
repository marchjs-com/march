`logManager` is the manager object behind `logger()`. It owns the single log hub (level, transports, redaction list) and its
configuration. App code uses `logger()`, `configureLog()` and `disposeLog()`; `logManager` is for code that needs the manager
itself.

## When to use

- To write logs: `logger()`. To change transports or level: `configureLog({ level, transports, redact, captureErrors })`.
- To ask about the manager without starting it: `logManager.alive()` and `logManager.config()`.

## How it works

It is a `Manager<LogHub, LogConfig>` produced by `defineManager("log", ...)`:

- `name` — `"log"`; the hub reports each written entry as `log:entry` (`{ level, scope, msg }`), a level change as
  `log:level`, plus `log:start` / `log:dispose`. Beacon sending reports `log:send` and `log:drop` (with `count`).
- `get()` — the hub, created on first call. `alive()` — `true` while it exists.
- `configure(partial)` — merges options and disposes the hub: `transports` is replaced as a whole, and the old transports'
  `dispose()` runs, which flushes a beacon queue first. Child loggers created from the old hub keep writing to the old
  transports, so create them again.
- `config()` — defaults: level `"info"`, a console transport, `redact` of `password`, `token`, `secret`, `authorization`,
  `card`, `cookie`, `captureErrors` false. `dispose()` — remove the error listeners and dispose every transport.

## Example

```ts
import { logManager, configureLog, logger, memoryTransport, consoleTransport, onManager } from "march/managers";

configureLog({ transports: [consoleTransport(), memoryTransport(50)], level: "debug" });

logManager.alive();                    // false until the first logger() call
logger().info("started");
logManager.alive();                    // true

onManager("log:entry", (m) => console.log("logged", m.detail)); // { level, scope, msg }
```

## Common mistakes

- Configuring while child loggers are in use: they point to the disposed hub; get new ones with `logger().child(...)`.
- Using `logManager.get()` to see if it runs; that creates it. Use `alive()`.
