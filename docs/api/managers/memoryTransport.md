`memoryTransport(size?)` is a log transport that keeps the most recent log entries in memory as a reactive list. A
transport is the place where `logger()` sends each entry (the console, a server, a buffer); this one exists so that the
app can show its own log: a debug panel, an "error report" dialog that attaches the last 100 lines, a test that checks
what was logged.

## When to use

- You want to render recent logs in the UI or attach them to a bug report: `memoryTransport`.
- You want entries in the browser console: `consoleTransport()`.
- You want entries sent to a server: `beaconTransport(url)`.
- They combine: pass several transports to `configureLog({ transports: [...] })`.

## Parameters

- `size`: how many entries to keep. Default `100`. Older entries are dropped.

## Returns

A `Transport` (it has `name: "memory"` and `write`) plus:

- `entries()`: a reactive accessor of `readonly LogEntry[]`, newest first. A `LogEntry` has `level`, `scope`, `msg`,
  `data?`, `at` (ms since epoch) and `seq` (increasing number).
- `clear()`: empties the list.

## How it works

`write(e)` does not touch the signal immediately; it queues a microtask that prepends the entry and trims to `size`.
This keeps a log call made inside a binding or effect from writing to a signal that the same binding reads. The effect
is that `entries()` updates a moment after the log call, not synchronously. The list contains entries that passed the
logger's level and redaction already.

## Example

```tsx
import { configureLog, consoleTransport, memoryTransport, logger } from "march/managers";

const mem = memoryTransport(200);
configureLog({ level: "debug", transports: [consoleTransport(), mem] });

logger().child("checkout").warn("slow payment", { ms: 4200 });

export function LogPanel() {
  return (
    <ul>
      <For each={mem.entries}>{(e) => <li>{e().level} [{e().scope}] {e().msg}</li>}</For>
    </ul>
  );
}
```

## Common mistakes

- Creating a new `memoryTransport()` on every call or render: keep one instance and put it in the config.
- Reading `entries()` right after logging in the same tick and expecting the new entry (it arrives in a microtask).
- Calling `configureLog` after logging: configuring disposes the logger instance, and entries written before are not
  moved into a new transport.
