`disposeLog()` shuts the logging manager down. The logger writes leveled entries (debug, info, warn, error) to
transports: the console, an in-memory list for panels, a batched beacon to a server. `disposeLog()` stops error capture
and disposes the transports. It returns nothing.

## When to use

- Sending the last queued entries and stopping before the app goes away (`beaconTransport` flushes on dispose).
- Test clean-up, especially with `captureErrors: true`, which listens to `error` and `unhandledrejection` on the window.
- Changing `level`, `transports`, `redact` or `captureErrors`: **configureLog** disposes for you.

## How it works

It removes the window `error` and `unhandledrejection` listeners and calls `dispose()` on every transport. For
`beaconTransport` that means one last flush of the waiting entries (if its `allow` function says yes; otherwise they are
dropped) and removal of its `visibilitychange` listener. `consoleTransport` and `memoryTransport` have no dispose. The
entries kept by a `memoryTransport` stay in that transport object. The next `logger()` call builds a new hub from the same
config, **reusing the same transport objects**: a beacon transport that was disposed has lost its hide-the-tab flush
listener, so create fresh transports in `configureLog` when you re-configure.

## Example

```ts
import { logger, configureLog, disposeLog, consoleTransport, beaconTransport } from "march/managers";

configureLog({ transports: [consoleTransport(), beaconTransport("/log", { minLevel: "error" })] });
logger().error("payment failed", { orderId: 42 });

addEventListener("pagehide", () => disposeLog());   // flush what is queued
```

## Common mistakes

- Expecting a disposed beacon transport to behave like new after the next `logger()`: build new transports.
- Calling `logger()` after dispose and assuming the old child loggers still work: they write to the old hub's settings;
  call `logger().child(...)` again.
