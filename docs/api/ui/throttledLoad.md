`throttledLoad(fn, info?, bytes?)` makes a lazy chunk wait as long as a file of that size would take on the throttled
network. It has the shape of a load runner, so you plug it into March's lazy loading with `setLoadRunner`; after that
every `lazy()` part and route chunk waits as a real request would, which lets you see your loading states on "Slow 3G"
without a real slow connection. MarchIDE's preview does exactly this.

## Parameters

- `fn` — `() => Promise<T>`: the real loader (usually `() => import("./Page.ts")`).
- `info` — `{ key?, kind? }` the lazy system passes: `key` becomes the name shown in the waterfall (default `"chunk"`).
- `bytes` — the size to pretend the chunk has, default 24 000 bytes. The wait is `latency` plus `bytes × 8 / down` ms.

## Returns

A `Promise<T>` of what `fn` resolves to, resolved after the wait. If the profile is offline it rejects with the offline
`TypeError` before `fn` runs, and the failure is recorded.

When the throttle is bypassed (`throttleBypass`), no limit is set, or the caller is outside the throttle's scope
(`setThrottleScope`), it just returns `fn()` untouched, like `throttledFetch`.

## Example

```ts
import { setLoadRunner } from "march/lazy";
import { throttledLoad, setThrottle } from "march/ui";

setThrottle({ down: 400, up: 400, latency: 2000 });          // "Slow 3G"
// Every lazy chunk now waits ~2 s + 24 kB at 400 kbit/s before it loads
setLoadRunner((fn, info) => throttledLoad(fn, info));

// Pretend a big chunk: 300 kB
setLoadRunner((fn, info) => throttledLoad(fn, info, 300_000));
```

## Common mistakes

- Setting a runner and never removing it: `setLoadRunner(null)` restores the normal loader.
- Expecting a real size: the chunk's true size is not known here, the `bytes` argument is only a guess.
