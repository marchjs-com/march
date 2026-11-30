`beaconTransport(url, options?)` is a log transport that sends log entries to your server in batches. March's logger
writes every entry to its transports; this one collects them and posts them as JSON in the background, using
`navigator.sendBeacon` (which still works while the page is closing) and falling back to `fetch` with `keepalive`.
It is how you get browser errors into your own backend without slowing the page.

## When to use

- Ship `warn` and `error` entries (crashes, failed requests) to your server for monitoring.
- Add it to `configureLog({ transports: [...] })` next to `consoleTransport()` and `memoryTransport()`.
- Sending nothing to a server (local only): leave it out.
- Anything that leaves the device may need consent: use `allow` (below).

## Parameters and returns

`beaconTransport(url: string, o?)` returns a transport with `name: "beacon"`, `write`, `flush`, `dispose` and
`queued()` (how many entries wait). Options:

- `minLevel` (`Level`, default `"warn"`): entries below it are ignored, so `debug` and `info` never go out by default.
- `batch` (number, default `20`): send as soon as this many entries wait.
- `interval` (ms, default `10000`): otherwise send this long after the first waiting entry (a timer runs only while
  entries wait).
- `allow` (`() => boolean`): checked at send time. When it returns `false`, the waiting entries are **dropped** (not
  kept for later) and nothing leaves the device. Use it for consent: `allow: () => consent.has("analytics")`.
- `send` (`(url, body) => boolean`): replace the sender (tests, custom headers). Return `true` when accepted.

Entries are also sent when the tab becomes hidden, and on `flush()` and `dispose()`. The body is a JSON array of log
entries (`{ level, scope, msg, data, at, seq }`) with the logger's redaction already applied. Results are reported on the
managers channel as `log:send` or `log:drop`.

## Example

```ts
import { configureLog, consoleTransport, beaconTransport, logger } from "march/managers";
import { consent } from "march/managers";

configureLog({
  level: "info",
  transports: [
    consoleTransport(),
    beaconTransport("/api/log", {
      minLevel: "error",                          // only errors leave the device
      batch: 10,
      allow: () => consent.has("analytics"),      // and only with consent
    }),
  ],
});

logger().error(new Error("Payment widget failed to load"));
```

## Common mistakes

- Expecting dropped entries to be sent later when consent arrives: with `allow` false they are discarded.
- Setting the logger `level` higher than `minLevel` (for example `level: "error"`, `minLevel: "info"`): the logger never
  hands the transport the lower entries.
- `sendBeacon` needs an endpoint that accepts `POST` with `application/json` and CORS-friendly cross-origin rules.
