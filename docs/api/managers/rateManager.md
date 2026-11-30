`rateManager` is the lifecycle handle of the rate-limit manager, the object behind `rateLimit()`. Use `rateLimit()` to
debounce, throttle and take quota units; use this handle when you need to know whether the limiter exists or to wipe
all quotas and timers at once, for example on sign-out or between tests.

## When to use

- Limiting calls: `rateLimit()`.
- Checking or resetting the whole manager: `alive()`, `dispose()`.
- Options: the rate limiter has none yet (`RateConfig` is empty), so `configure` has nothing to change; there is no
  `configureRateLimit`.

## Members

- `name`: `"rate"`, the prefix of its events (`rate:take`, `rate:blocked`, `rate:reset`, `rate:pause`).
- `get()`: the instance, created on first call. Reactive: bindings follow a re-created instance.
- `alive()`: whether an instance exists.
- `config()`: the options (an empty object today).
- `configure(partial)`: merges options and disposes a live instance, like every manager. With no options it only acts
  as a reset.
- `dispose()`: clears every pending timer and forgets all quotas. Debounced and throttled functions made earlier lose
  their pending timers; quotas are re-created from zero on next use.

## Example

```ts
import { rateManager, rateLimit } from "march/managers";

const q = rateLimit().quota("export", { limit: 3, per: "1m" });
q.take(); q.take();
console.log(q.remaining());      // 1

rateManager.dispose();           // wipes all quotas and timers

console.log(rateManager.alive()); // false
const again = rateLimit().quota("export", { limit: 3, per: "1m" });
console.log(again.remaining());  // 3: a fresh quota
```

## Common mistakes

- Keeping a `Quota` object after `dispose()`: it is no longer registered; ask `rateLimit().quota(key, ...)` again.
- Using `dispose()` to "unblock" users in production code: use `quota.reset()` for one key.
