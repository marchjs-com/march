`disposeRateLimit()` shuts the rate limit manager down. That manager holds the app's debounce, throttle and quota
state (for example "3 exports per minute"). `disposeRateLimit()` cancels every waiting timer, forgets every quota and
returns nothing.

## When to use

- Signing out: the next user must not inherit the previous user's used-up quotas.
- Test clean-up, so no waiting timer fires in a later test.
- There is no `configureRateLimit` (the manager has no options), so dispose is the only way to reset everything.
- To reset just one quota: `rateLimit().quota("export", …).reset()`.

## How it works

It clears every timer the limiter scheduled: pending debounced and throttled calls, quota refresh timers, and forgets all
quotas (including a pause started with `pause(key, ms)`). **A debounced call that was waiting is never run**: it is
dropped, not flushed. Call `flush()` on the debounced function first if the last call must happen. The functions returned
by `debounce` and `throttle` before the dispose still work as plain functions, but their timers are no longer tracked; create
new ones from the next `rateLimit()` call.

## Example

```ts
import { rateLimit, disposeRateLimit } from "march/managers";

const save = rateLimit().debounce(() => api.save(doc), 500);
const exports = rateLimit().quota("export", { limit: 3, per: "1m" });
exports.take();
console.log(exports.remaining());   // 2

save.flush();                       // run the waiting save before dropping the timers
disposeRateLimit();

console.log(rateLimit().quota("export", { limit: 3, per: "1m" }).remaining()); // 3: a fresh quota
```

## Common mistakes

- Disposing with a waiting debounce and losing its last call: flush first.
- Reusing quota objects from before the dispose: ask `rateLimit().quota(...)` again.
