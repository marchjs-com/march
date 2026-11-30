`setThrottle(profile)` chooses the network the page pretends to be on. After it, requests that go through the throttle
wait the profile's latency, upload at its outgoing speed, download at its incoming speed, or fail at once when the
profile is offline. It is what the NetworkThrottle panel calls when you click a preset or move a slider, and you can
call it yourself from code, a test or a keyboard shortcut.

## When to use

- To drive the throttle without showing the panel (an automated test of a loading state, a "simulate slow network" menu
  item).
- To restore a saved network at startup.
- To clear the limit: `setThrottle(null)` or `setThrottle({})`.

Setting a profile does not wrap `fetch` by itself. Something must call `installThrottle()` first; a mounted
`<NetworkThrottle />` does it for you.

## Parameters

- `profile` — `{ offline?, down?, up?, latency? }` or `null`. `down` / `up`: kbit/s (`null`, `0` or missing: no limit
  in that direction). `latency`: ms added before each request is answered. `offline: true`: every request fails with a
  `TypeError`. `null` or `{}`: no limit at all.

The object is copied, so later changes to your own object do nothing. Every listener registered with `onThrottle()` is
called.

## Example

```ts
import { setThrottle, installThrottle } from "march/ui";

const uninstall = installThrottle();            // wrap fetch / XMLHttpRequest once

// "Slow 3G": 400 kbit/s both ways and two seconds of latency
setThrottle({ down: 400, up: 400, latency: 2000 });
const res = await fetch("/api/report");         // answered after ~2 s, body paced at 400 kbit/s

setThrottle({ offline: true });                 // the next request rejects
setThrottle(null);                              // back to full speed
uninstall();
```

## Common mistakes

- Forgetting `installThrottle()`: the profile changes but nothing is slowed.
- Thinking in bytes: the units are kilobits per second. A 1 MB file at `down: 8000` takes one second.
- Expecting requests already in flight to restart: a request that is waiting keeps its wait; the new profile applies to
  the data still to be paced and to later requests.
