`channelDevtools` is a small object for looking inside the channel system while you develop: the recent messages that
were sent, a live feed of new ones, and a table of the app-wide channels with their listener counts and last values.
It answers "who sent that, who heard it, and why did nothing happen?" without adding `console.log` to every listener.

## When to use

- A dev panel, a debug overlay or the browser console: **channelDevtools.traffic()**, **watch()**, **channels()**.
- Assertions in tests ("this action emitted `cart.changed` once"): read `traffic()` after the action.
- Production behaviour: do not rely on it. Recording is on only while `DEV.enabled` is true unless you turn it on with
  `configure`.

## How it works

Every `emit` is recorded as a `TrafficEntry`: `{ seq, time, name, payload, from, scope, listeners }` (`from` is
`"local"` or `"tab"`, `scope` the bus label, `listeners` the number that received it, wildcard listeners included).
Only the newest 200 are kept by default. Members:

- `traffic()` — a copy of the recorded entries, oldest first.
- `watch(fn)` — calls `fn(entry)` for every message from now on; returns the unsubscribe function, and is removed with
  the component that called it. A throwing watcher is reported and does not break emits.
- `clear()` — empties the log.
- `configure({ enabled?, size? })` — turn recording on or off, change how many entries are kept (0 keeps none).
- `channels()` — the **app-wide** channels: `{ name, options, listeners, last, kept }`. Scoped buses are not listed.
- `wildcards()` — how many wildcard listeners the app-wide bus has.

## Example

```ts
import { channelDevtools, channel } from "march/channel";

const added = channel<{ id: string }>("cart.added");

channelDevtools.configure({ enabled: true, size: 50 });   // also record outside dev mode
const stop = channelDevtools.watch((e) => console.log(`#${e.seq} ${e.name}`, e.payload, `-> ${e.listeners} listeners`));

added.emit({ id: "a1" });
console.table(channelDevtools.channels());                  // name, listeners, last message…
console.log(channelDevtools.traffic().at(-1)?.scope);       // "app"
stop();
```

## Common mistakes

- Reading `traffic()` in production and finding it empty: recording is off unless enabled.
- Keeping large payloads in the log: entries hold references to the payloads, so raise `size` carefully.
- Looking for scoped channels in `channels()`: it lists only the app-wide bus; use `traffic()` (it has the `scope`).
