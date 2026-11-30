`backoff(n, options?)` returns how many milliseconds to wait before reconnect attempt number `n`. The wait grows
exponentially (each failure doubles it) up to a cap, and a random jitter spreads clients out so that, after a server
restart, thousands of browsers do not all reconnect at the same instant. `ManagedSocket` uses it for its reconnects; use it
for your own polling or retry loops.

## Parameters and returns

- `n` — the attempt number, starting at `0` for the first retry.
- `options.min` — the wait for attempt 0, in ms. Default `500`.
- `options.factor` — the multiplier per attempt. Default `2`.
- `options.max` — the cap before jitter, in ms. Default `30000`.
- `options.jitter` — a fraction from 0 to 1. The result is the base wait multiplied by a random number between
  `1 - jitter` and `1 + jitter`. Default `0.3`; use `0` for exact values.
- Returns a whole number of milliseconds (rounded). Because of jitter, the result can be a little above `max`.

With the defaults the base waits are 500, 1000, 2000, 4000, 8000, 16000, 30000, 30000 … ms.

## Example

```ts
import { backoff, net } from "march/net";

backoff(0, { jitter: 0 });   // 500
backoff(3, { jitter: 0 });   // 4000
backoff(10, { jitter: 0 });  // 30000 (capped)
backoff(2);                  // 1400 to 2600 (2000 ± 30%)

// A polling loop that slows down while the server is failing
export async function pollUntilOk(url: string) {
  for (let attempt = 0; ; attempt++) {
    try { return await net.get(url, { retry: false }); }
    catch { await new Promise((r) => setTimeout(r, backoff(attempt, { min: 1000, max: 20_000 }))); }
  }
}
```

## Common mistakes

- Passing a count starting at 1 and skipping the shortest wait: the first retry is `n = 0`.
- Using `jitter: 0` for many clients: they all retry together again.
- Expecting the result to never exceed `max`: jitter is applied after the cap.
