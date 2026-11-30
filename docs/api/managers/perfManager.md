`perfManager` is the lifecycle handle of the performance manager: the object behind `perf()`. `perf()` gives you the
measuring instance; `perfManager` controls whether that instance exists and with which options. Normal code uses `perf()`
and `configurePerf()`; use the handle for tests, devtools or sign-out cleanup.

## When to use

- Measuring: `perf()`.
- Changing options: `configurePerf({ keep: 200, prefix: "app:" })`, which is `perfManager.configure(...)`.
- Stopping the observers (they are `PerformanceObserver`s) or checking they are running: `perfManager.dispose()` /
  `perfManager.alive()`.

## Members

- `name`: `"perf"`, the prefix of its events (`perf:vital`, `perf:measure`, `perf:longtask`).
- `get()`: the instance, created on first call (this is when the observers start). It is reactive, so bindings follow a
  re-configured instance.
- `alive()`: whether an instance exists.
- `config()`: current options. `keep` is how many measures `measures()` holds (default 50); `prefix` is put in front of
  every mark and measure name on the browser timeline (default `"m:"`).
- `configure(partial)`: merges options, disposes a live instance and lets the next `get()` build a new one. Vitals,
  measures and the long-task count start from empty again.
- `dispose()`: disconnects the observers and clears the report listeners; the next `get()` starts everything again.

## Example

```ts
import { perfManager, configurePerf, perf } from "march/managers";

configurePerf({ prefix: "shop:", keep: 100 });

perf().mark("checkout:start");          // timeline entry "shop:checkout:start"
console.log(perfManager.alive());       // true
console.log(perfManager.config().keep); // 100

perfManager.dispose();                  // observers disconnected, values forgotten
```

## Common mistakes

- Configuring after you have collected data and expecting it to stay: the instance is recreated.
- Using the manager object to measure: call `perf()`.
