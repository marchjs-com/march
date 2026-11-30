`logger()` returns the app's logger: one place to write messages (`debug`, `info`, `warn`, `error`) that decides where
they go. Instead of scattered `console.log` calls you log through it, and the app chooses what happens: print to the
console during development, keep the last entries in a list for an in-app panel, send errors to your server in
production. It also hides secrets in the data you attach and lets you create named child loggers.

## When to use

- Anything you want to keep or send: errors, important events, diagnostics.
- A debug panel inside the app: add `memoryTransport()` and show its reactive `entries()`.
- Error reporting: add `beaconTransport("/log", { allow: () => consented })` and `captureErrors: true`.
- For quick throwaway output while coding, `console.log` is fine; for anything shipped use the logger.

## How it works

`logger()` returns the log hub (a lazily created singleton). Each call (`log.info("paid", { total: 42 })`) does this:

1. Skip it if its level is below the current minimum (`"info"` by default; see `LEVELS`).
2. Build an entry `{ level, scope, msg, data, at, seq }`. If the first argument is an `Error`, the message is its
   `message` and the error (name, message, stack) goes into `data.error`.
3. Merge the child's fields with the call's `data` and **redact** it: any key named like `password`, `token`, `secret`,
   `authorization`, `card`, `cookie` (case-insensitive, nested up to 5 levels) becomes `"[redacted]"`. Change the list
   with `configureLog({ redact: [...] })`.
4. Give the entry to every transport; a transport that throws is reported to `console.error` and does not stop the others.

Built-in transports: `consoleTransport()` (default), `memoryTransport(size)` (a reactive list, newest first) and
`beaconTransport(url, opts)` (batches and posts with `sendBeacon`; `minLevel` default `"warn"`; `allow()` gates sending
and the queue is dropped while it says no).

## Methods

- `debug`, `info`, `warn`, `error(msg, data?)`.
- `child(scope, fields?)` — a logger whose entries carry the scope (joined with `.`: `checkout.pay`) and extra fields.
- `setLevel(level)` and `level()` (reactive) — change the minimum without a restart. `flush()` — flush every transport.

## Example

```ts
import { logger, configureLog, consoleTransport, memoryTransport, beaconTransport } from "march/managers";

const memory = memoryTransport(200);
configureLog({
  level: "info",
  captureErrors: true, // also logs uncaught errors and unhandled rejections
  transports: [consoleTransport(), memory, beaconTransport("/log", { allow: () => hasAnalyticsConsent() })],
});

const log = logger().child("checkout", { cartId: "c-17" });
log.info("paid", { total: 42, card: "4242 4242" }); // card is stored as "[redacted]"
log.error(new Error("payment failed"));              // keeps name, message and stack

// in a panel: memory.entries() is a signal
```

## Common mistakes

- Calling `configureLog` after the first `logger()` call and expecting existing child loggers to follow: configuring
  disposes the hub, so get a new one with `logger()`.
- Logging secrets under a key that is not in `redact`: add the key, or leave the value out.
- Assuming `debug` shows up by default: the level is `"info"`; lower it with `setLevel("debug")`.
