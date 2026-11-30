`consoleTransport()` creates the log transport that writes entries to the browser console. A transport is where the log
manager sends each entry; this one is the default and the simplest: an `info` entry goes to `console.info`, a `warn` to
`console.warn`, and so on.

## When to use

- You call `configureLog({ transports: [...] })` and still want output in the developer tools: put
  `consoleTransport()` in the list next to `memoryTransport()` or `beaconTransport()`.
- You do not need it if you never set `transports`: the default list is `[consoleTransport()]`.
- Leave it out in production if you do not want users to see logs in their console.

## How it works

It takes no arguments and returns a transport object `{ name: "console", write }`. For every entry above the
configured level, `write` calls the console method that has the entry's level name (`debug`, `info`, `warn`, `error`,
or `console.log` if missing) with the text `[scope] message` and, when there is data, the data object as a second
argument. An entry with no scope shows as `[app]`. The data has already been scrubbed of secret keys by the log manager
before it reaches any transport.

## Returns

A `Transport` (`{ name, write }`, no `flush` or `dispose`).

## Example

```ts
import { configureLog, consoleTransport, memoryTransport, logger } from "march/managers";

const isDev = location.hostname === "localhost";

configureLog({
  level: isDev ? "debug" : "warn",
  transports: isDev ? [consoleTransport(), memoryTransport(200)] : [memoryTransport(200)],
});

logger().child("cart").info("added", { id: 7 }); // console shows: [cart] added { id: 7 }
```

## Common mistakes

- Replacing `transports` with only a beacon and expecting console output.
- Reading the console for secrets you redacted: redaction happens before the transport, so values show as `[redacted]`.
