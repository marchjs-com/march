`configureLog` decides what the app's logger writes, where it writes it, and which values it hides. The log manager
(`logger()`) gives you `debug`, `info`, `warn` and `error` methods, scoped child loggers and structured fields. Each
entry is passed to transports: the console, an in-memory list for a debug panel, or a batched upload to your server.
This function chooses the lowest level, the transports and the secret key names.

## When to use

- Send warnings and errors to your server (`beaconTransport`) and keep the console quiet in production.
- Show recent logs in an admin panel (`memoryTransport`).
- Add your own secret keys to the redaction list, or start capturing uncaught errors.
- To change only the level at run time, call `logger().setLevel("debug")` instead; it needs no reconfigure.

## How it works

`configureLog(config)` merges the options and disposes the live manager: the global error listeners are removed and each
transport's `dispose()` runs (the beacon transport sends what it still holds). The next `logger()` call builds a new
hub. The transports you pass are reused, so create them once and keep them if you reconfigure again.

Every call checks the level first, then merges the scope's fields with the data and replaces the values of redacted
keys (any depth, up to 5 levels, case-insensitive) with `"[redacted]"`. An `Error` becomes `{ name, message, stack }`.

## Parameters

- `config.level` — `"debug"`, `"info"`, `"warn"` or `"error"`. Entries below it are dropped. Default `"info"`.
- `config.transports` — `Transport[]`, each with `name` and `write(entry)`. Default: `[consoleTransport()]`. The list
  replaces the default, so include `consoleTransport()` if you still want the console.
- `config.redact` — key names whose values are hidden. Default `password`, `token`, `secret`, `authorization`, `card`,
  `cookie`. The match is on the exact key name, so add `cardNumber` too if you use it.
- `config.captureErrors` — `true` logs uncaught errors and unhandled promise rejections as `error` entries with scope
  `"window"`. Default `false`.

## Returns

Nothing (`void`).

## Example

```ts
import { configureLog, consoleTransport, memoryTransport, beaconTransport, logger } from "march/managers";
import { consent } from "march/managers";

export const logs = memoryTransport(200); // logs.entries() feeds a debug panel

configureLog({
  level: "info",
  captureErrors: true,
  transports: [consoleTransport(), logs, beaconTransport("/log", { allow: () => consent.has("analytics") })],
});

logger().child("checkout").warn("payment retry", { attempt: 2, token: "abc" }); // token is redacted
```

## Common mistakes

- Passing `transports` without `consoleTransport()` and wondering why the console is empty.
- Redacting `card` and logging `cardNumber`: only exact key names match.
